import {
  buildStripeAppAuthorizeUrl,
  CATCH_UP_JOB,
  FIRST_LOAD_JOB,
  handleStripeAppCallback,
  hashStripeAccountId,
  saveStripeAppConnection,
  type Clock,
  type CursorStore,
  type FetchLike,
  type SecretStore,
  type StripeAppConfig,
  type StripeConnectionRecord,
} from '@stratiq/connectors/stripe-data';

/**
 * One-click Stripe through the StratiqAI Stripe App (ADR-0103), start and finish. Kept apart from the
 * routes so it can be tested without a server; the routes add the session, the cookie and redirects.
 *
 * Start: a signed, expiring `state` (company, person, a nonce also kept in an httpOnly cookie), then the
 * app's install page on Stripe. Finish: `state` and its nonce are checked, it must name the signed-in
 * person's company, the code is swapped for tokens, and the tokens go to the secret store. The
 * `connections` row gets only a fingerprint of the account.
 */
export const STRIPE_NONCE_COOKIE = 'stratiq-stripe-connect';
export const STRIPE_CONNECT_COOKIE_PATH = '/api/connect/stripe';

export function startStripeConnect(input: {
  config: StripeAppConfig;
  companyId: string;
  userId: string;
  nonce: string;
  clock: Clock;
}): string {
  return buildStripeAppAuthorizeUrl(input).url;
}

export type StripeConnectFinish =
  | { ok: true; record: StripeConnectionRecord; accountChanged: boolean }
  | { ok: false; code: 'cancelled' | 'invalid-state' | 'failed' | 'wrong-company'; reason: string };

export async function finishStripeConnect(input: {
  config: StripeAppConfig;
  query: { code?: string | null; state?: string | null; error?: string | null };
  nonce: string | undefined;
  companyId: string;
  userId: string;
  /** The fingerprint of the account connected before, if any. */
  previousAccountHash: string | null;
  secrets: SecretStore;
  cursors: CursorStore;
  fetch: FetchLike;
  clock: Clock;
}): Promise<StripeConnectFinish> {
  const result = await handleStripeAppCallback({
    config: input.config,
    query: input.query,
    expectedNonce: input.nonce,
    fetch: input.fetch,
    clock: input.clock,
  });
  if (!result.ok) return result;
  if (result.state.companyId !== input.companyId || result.state.userId !== input.userId)
    return {
      ok: false,
      code: 'wrong-company',
      reason: 'this connection was started for another company or person',
    };
  // A different (or unknown, e.g. the practice key's) account than before: its 24 months load from
  // the start, not from old cursors. Reconnecting the same account carries on from where it was.
  const accountChanged = input.previousAccountHash !== hashStripeAccountId(result.secret.accountId);
  if (accountChanged)
    for (const job of [FIRST_LOAD_JOB, CATCH_UP_JOB])
      await input.cursors.clearJob({ companyId: input.companyId, source: 'stripe', job });
  const record = await saveStripeAppConnection({
    callback: result,
    secrets: input.secrets,
    nowIso: new Date(input.clock.now()).toISOString(),
  });
  return { ok: true, record, accountChanged };
}
