/**
 * How the Stripe data connector proves who it is (spike S0.5.1, ADR-0022).
 *
 * - `direct-key`: a read-only key for one account. Tonight this is the practice sandbox key; later it
 *   is also the "paste a restricted key" fallback (owner's Q15).
 * - `connect`: one-click Stripe. Our platform key plus the founder's account ID in `Stripe-Account`.
 *
 * Nothing else in the connector knows which kind it has. Switching to one-click changes only this value.
 */
export type StripeCredentials =
  { kind: 'direct-key'; key: string } | { kind: 'connect'; platformKey: string; accountId: string };

const TEST_KEY = /^(sk|rk)_test_/;

/** The key that goes into the `Authorization` header. */
export function apiKeyOf(credentials: StripeCredentials): string {
  return credentials.kind === 'direct-key' ? credentials.key : credentials.platformKey;
}

/**
 * Throws unless the key is a test-mode secret or restricted key. V1 never reads a live account, and the
 * practice sandbox must never be reached with anything else (CLAUDE.md rule 10). The error never
 * contains the key.
 */
export function assertTestModeCredentials(credentials: StripeCredentials): void {
  if (!TEST_KEY.test(apiKeyOf(credentials)))
    throw new Error('Refusing to use a Stripe key that is not a test-mode key (sk_test_ or rk_test_).');
  if (credentials.kind === 'connect' && !/^acct_[0-9A-Za-z]+$/.test(credentials.accountId))
    throw new Error('The connected Stripe account ID is not shaped like acct_….');
}

/** Request headers for a read of this account. */
export function authHeaders(credentials: StripeCredentials): Record<string, string> {
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKeyOf(credentials)}` };
  if (credentials.kind === 'connect') headers['Stripe-Account'] = credentials.accountId;
  return headers;
}
