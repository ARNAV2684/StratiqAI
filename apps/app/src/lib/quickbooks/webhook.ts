import {
  hashRealmId,
  parseIntuitWebhook,
  realmsToSync,
  verifyIntuitWebhookSignature,
} from '@stratiq/connectors/quickbooks';

/**
 * S7.3.2 · Intuit's change notifications. The signature is checked on the raw body with the
 * verifier token; each company (realm) named is found by its fingerprint and a change-feed sync is
 * asked for. Intuit gets a quick 200 once the signature is good; the nightly run catches anything missed.
 */
export interface QuickBooksWebhookDeps {
  /**
   * The verifier tokens, one per Intuit environment (ADR-0108): the development keys' and the
   * production keys' Webhooks pages each show their own. Empty ones are ignored.
   */
  verifierTokens: readonly (string | undefined)[];
  companiesForRealm(realmHash: string): Promise<string[]>;
  changed(companyId: string): Promise<void>;
}

export async function handleQuickBooksWebhook(
  rawBody: string,
  signatureHeader: string | null,
  deps: QuickBooksWebhookDeps,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const tokens = deps.verifierTokens.filter((t): t is string => Boolean(t));
  if (tokens.length === 0) return { status: 503, body: { error: 'the QuickBooks webhook is not set up' } };
  const checks = tokens.map((t) => verifyIntuitWebhookSignature(t, rawBody, signatureHeader));
  const failed = checks.find((c) => !c.ok);
  if (!checks.some((c) => c.ok))
    return { status: 401, body: { error: failed && !failed.ok ? failed.reason : 'bad signature' } };
  let realms: string[];
  try {
    realms = realmsToSync(parseIntuitWebhook(rawBody));
  } catch {
    return { status: 400, body: { error: 'the notification could not be read' } };
  }
  let companies = 0;
  for (const realm of realms)
    for (const companyId of await deps.companiesForRealm(hashRealmId(realm))) {
      await deps.changed(companyId);
      companies += 1;
    }
  // No realm or company IDs in the answer.
  return { status: 200, body: { received: true, companies } };
}
