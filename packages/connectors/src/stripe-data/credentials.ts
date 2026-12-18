/**
 * How the Stripe data connector proves who it is (spike S0.5.1, ADR-0022, ADR-0103).
 *
 * - `direct-key`: a read-only key for one account. The practice sandbox key, and later the
 *   "paste a restricted key" fallback (owner's Q15).
 * - `connect`: Connect OAuth. Our platform key plus the founder's account ID in `Stripe-Account`.
 * - `app-oauth`: one-click through the StratiqAI Stripe App. A short-lived access token for the
 *   founder's account, already refreshed by `freshStripeAppAccess` before it gets here.
 *
 * Nothing else in the connector knows which kind it has.
 */
export type StripeCredentials =
  | { kind: 'direct-key'; key: string }
  | { kind: 'connect'; platformKey: string; accountId: string }
  | {
      kind: 'app-oauth';
      accessToken: string;
      accountId: string;
      livemode: boolean;
      /** Set by `loadStripeCredentials` from STRIPE_APP_ALLOW_LIVE. Without it a live token is refused. */
      liveAllowed?: boolean;
    };

const TEST_KEY = /^(sk|rk)_test_/;
const LIVE_KEY = /^(sk|rk)_live_/;

/** The key that goes into the `Authorization` header. */
export function apiKeyOf(credentials: StripeCredentials): string {
  if (credentials.kind === 'direct-key') return credentials.key;
  if (credentials.kind === 'connect') return credentials.platformKey;
  return credentials.accessToken;
}

/**
 * Throws unless the credentials can only read test data, the practice sandbox's included (CLAUDE.md
 * rule 10). The one exception: a Stripe App connection to a founder's live Stripe, made and read only
 * while STRIPE_APP_ALLOW_LIVE=true (Arnav, 17 Dec 2026), which `loadStripeCredentials` marks
 * `liveAllowed`. An app access token has no documented prefix, so a test one is accepted when it isn't
 * a live key and the token response said `livemode: false`. The error never contains the key.
 */
export function assertTestModeCredentials(credentials: StripeCredentials): void {
  if (credentials.kind === 'app-oauth') {
    const live = credentials.livemode || LIVE_KEY.test(credentials.accessToken);
    if (live && !(credentials.livemode && credentials.liveAllowed === true))
      throw new Error('Refusing to use a live-mode Stripe App token (live Stripe is switched off).');
  } else if (!TEST_KEY.test(apiKeyOf(credentials)))
    throw new Error('Refusing to use a Stripe key that is not a test-mode key (sk_test_ or rk_test_).');
  if (credentials.kind !== 'direct-key' && !/^acct_[0-9A-Za-z]+$/.test(credentials.accountId))
    throw new Error('The connected Stripe account ID is not shaped like acct_….');
}

/** Request headers for a read of this account. */
export function authHeaders(credentials: StripeCredentials): Record<string, string> {
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKeyOf(credentials)}` };
  if (credentials.kind === 'connect') headers['Stripe-Account'] = credentials.accountId;
  return headers;
}
