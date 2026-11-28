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
  verifierToken: string | undefined;
  companiesForRealm(realmHash: string): Promise<string[]>;
  changed(companyId: string): Promise<void>;
}

export async function handleQuickBooksWebhook(
  rawBody: string,
  signatureHeader: string | null,
  deps: QuickBooksWebhookDeps,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!deps.verifierToken) return { status: 503, body: { error: 'the QuickBooks webhook is not set up' } };
  const check = verifyIntuitWebhookSignature(deps.verifierToken, rawBody, signatureHeader);
  if (!check.ok) return { status: 401, body: { error: check.reason } };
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
