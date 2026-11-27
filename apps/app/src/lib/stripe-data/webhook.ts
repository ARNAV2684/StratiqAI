import {
  hashStripeAccountId,
  verifyStripeDataSignature,
  type StripeEventOutcome,
} from '@stratiq/connectors/stripe-data';

/**
 * S6.3.1 · What the data webhook does with an event about a **client's own** Stripe account. The
 * billing Stripe never comes here (ADR-0008). Kept apart from the route so it can be tested without
 * a server.
 *
 * 1. Check the signature on the raw body (STRIPE_DATA_WEBHOOK_SECRET).
 * 2. Find the companies connected to the event's account, by its fingerprint: the account ID itself
 *    is never stored outside the secret store (ADR-0071).
 * 3. Store the event and the object it carries in each company's raw store, once per event ID and
 *    never over a newer copy (the library's `handleStripeDataEvent`).
 * 4. Ask for the cleaned rows to be rebuilt. `account.application.deauthorized` marks the connection
 *    disconnected.
 *
 * Once the signature is good, Stripe gets a 2xx quickly, so it doesn't send again an event we
 * already kept; anything missed is caught up by the nightly run.
 */
export interface StripeWebhookDeps {
  secret: string | undefined;
  nowSeconds: number;
  /** Companies connected to the account with this fingerprint. */
  companiesForAccount(externalAccountHash: string): Promise<string[]>;
  handleEvent(companyId: string, event: Record<string, unknown>): Promise<StripeEventOutcome>;
  /** The cleaned rows should be rebuilt for this company. */
  changed(companyId: string): Promise<void>;
  disconnected(companyId: string): Promise<void>;
}

export interface StripeWebhookResponse {
  status: number;
  body: Record<string, unknown>;
}

export async function handleStripeDataWebhook(
  rawBody: string,
  signatureHeader: string | null,
  deps: StripeWebhookDeps,
): Promise<StripeWebhookResponse> {
  if (!deps.secret) return { status: 503, body: { error: 'the data webhook is not set up' } };
  const check = verifyStripeDataSignature(deps.secret, rawBody, signatureHeader, deps.nowSeconds);
  if (!check.ok) return { status: 400, body: { error: check.reason } };

  let event: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      throw new Error('not an object');
    event = parsed as Record<string, unknown>;
  } catch {
    return { status: 400, body: { error: 'body is not a JSON object' } };
  }
  const id = typeof event.id === 'string' ? event.id : null;
  const account = typeof event.account === 'string' ? event.account : null;
  // Only one-click (Connect) accounts send us events. The practice sandbox, read by a direct key,
  // has no webhook endpoint (CLAUDE.md rule 10): its changes come in through the nightly run.
  if (!account)
    return { status: 200, body: { received: true, id, handled: 0, reason: 'no connected account' } };

  const companies = await deps.companiesForAccount(hashStripeAccountId(account));
  const outcomes: string[] = [];
  for (const companyId of companies) {
    const outcome = await deps.handleEvent(companyId, event);
    outcomes.push(outcome.status);
    if (outcome.status === 'deauthorized') await deps.disconnected(companyId);
    else if (outcome.status === 'applied' && outcome.changed) await deps.changed(companyId);
  }
  // No company or account IDs in the answer: Stripe only needs to know it arrived.
  return { status: 200, body: { received: true, id, handled: companies.length, outcomes } };
}
