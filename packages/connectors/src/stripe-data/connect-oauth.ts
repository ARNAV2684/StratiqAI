import { createOAuthState, verifyOAuthState, type OAuthStatePayload } from '../shared/oauth-state';
import type { Clock, FetchLike } from '../shared/types';
import { isJsonObject, str } from '../shared/types';
import type { StripeCredentials } from './credentials';

/**
 * One-click Stripe: Connect OAuth with the read-only scope (ADR-0022). Library half of S6.1.1 and
 * S6.1.3. The HTTP routes (start, callback, disconnect) belong to the app and call these helpers.
 *
 * Everything sits behind the flag `STRIPE_CONNECT_ENABLED`. Until a StratiqAI platform account exists,
 * the flag stays off and the connector reads the sandbox with a direct key.
 *
 * The POST requests here go to Stripe's OAuth endpoints on `connect.stripe.com` with the platform's
 * credentials. They never touch the practice sandbox, and the data client (`client.ts`) stays GET-only.
 */
export const STRIPE_CONNECT_AUTHORIZE_URL = 'https://connect.stripe.com/oauth/authorize';
export const STRIPE_CONNECT_TOKEN_URL = 'https://connect.stripe.com/oauth/token';
export const STRIPE_CONNECT_DEAUTHORIZE_URL = 'https://connect.stripe.com/oauth/deauthorize';
export const STRIPE_CONNECT_SCOPE = 'read_only';

export interface StripeConnectConfig {
  /** The platform's Connect client ID (`ca_…`). Not a secret, but never needed in the browser. */
  clientId: string;
  /** The platform account's secret key. Test mode only in V1. */
  platformKey: string;
  /** Must match a redirect registered on the platform, e.g. `http://localhost:3000/api/connect/stripe/callback`. */
  redirectUri: string;
  /** Signs the `state` value. Any long random server-side secret. */
  stateSecret: string;
}

/** The flag and the settings, read from an environment record the caller passes in. */
export function stripeConnectFromEnv(
  env: Record<string, string | undefined>,
  redirectUri: string,
  stateSecret: string,
): { enabled: false; reason: string } | { enabled: true; config: StripeConnectConfig } {
  if (env.STRIPE_CONNECT_ENABLED !== 'true')
    return { enabled: false, reason: 'STRIPE_CONNECT_ENABLED is not "true"' };
  const clientId = env.STRIPE_CONNECT_CLIENT_ID;
  const platformKey = env.STRIPE_PLATFORM_SECRET_KEY;
  if (!clientId || !platformKey)
    return { enabled: false, reason: 'STRIPE_CONNECT_CLIENT_ID or STRIPE_PLATFORM_SECRET_KEY is empty' };
  if (!/^(sk|rk)_test_/.test(platformKey))
    return { enabled: false, reason: 'the platform key is not a test-mode key' };
  return { enabled: true, config: { clientId, platformKey, redirectUri, stateSecret } };
}

/** Step 1: where to send the founder. Returns the URL and the nonce to bind to their browser. */
export function buildStripeAuthorizeUrl(input: {
  config: StripeConnectConfig;
  companyId: string;
  userId: string;
  clock: Clock;
  nonce?: string;
}): { url: string; state: string } {
  const state = createOAuthState({
    secret: input.config.stateSecret,
    provider: 'stripe',
    companyId: input.companyId,
    userId: input.userId,
    clock: input.clock,
    nonce: input.nonce,
  });
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: input.config.clientId,
    scope: STRIPE_CONNECT_SCOPE,
    redirect_uri: input.config.redirectUri,
    state,
  });
  return { url: `${STRIPE_CONNECT_AUTHORIZE_URL}?${params.toString()}`, state };
}

export type StripeCallbackResult =
  | {
      ok: true;
      state: OAuthStatePayload;
      /** Goes to the secret store only. Never to a log, a URL or the browser. */
      accountId: string;
      livemode: boolean;
      scope: string;
      credentials: StripeCredentials;
    }
  | {
      ok: false;
      /** `cancelled`: the founder said no. `invalid-state`: possible forgery. `failed`: Stripe refused. */
      code: 'cancelled' | 'invalid-state' | 'failed' | 'wrong-scope';
      /** Safe to log and show: holds no code, token or account ID. */
      reason: string;
    };

/**
 * Step 2: the callback. Checks `state`, then swaps the one-time `code` for the connected account ID.
 * With the read-only scope we keep only the account ID and read through our platform key, so Stripe's
 * access and refresh tokens are dropped here and never stored.
 */
export async function handleStripeCallback(input: {
  config: StripeConnectConfig;
  /** The callback's query string values. */
  query: {
    code?: string | null;
    state?: string | null;
    error?: string | null;
    error_description?: string | null;
  };
  /** The nonce bound to the browser when the flow started (cookie). Compared when given. */
  expectedNonce?: string;
  fetch: FetchLike;
  clock: Clock;
}): Promise<StripeCallbackResult> {
  const checked = verifyOAuthState({
    secret: input.config.stateSecret,
    state: input.query.state,
    provider: 'stripe',
    clock: input.clock,
  });
  if (!checked.ok) return { ok: false, code: 'invalid-state', reason: checked.reason };
  if (input.expectedNonce !== undefined && input.expectedNonce !== checked.payload.nonce)
    return { ok: false, code: 'invalid-state', reason: 'state does not belong to this browser' };
  if (input.query.error)
    return input.query.error === 'access_denied'
      ? { ok: false, code: 'cancelled', reason: 'the founder did not approve access' }
      : { ok: false, code: 'failed', reason: `Stripe returned the error "${input.query.error}"` };
  if (!input.query.code) return { ok: false, code: 'failed', reason: 'the callback has no code' };

  const response = await input.fetch(STRIPE_CONNECT_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.config.platformKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: input.query.code }).toString(),
  });
  let body: unknown;
  try {
    body = JSON.parse(await response.text());
  } catch {
    body = null;
  }
  if (!response.ok || !isJsonObject(body)) {
    const error = str(body, 'error') ?? `HTTP ${response.status}`;
    return { ok: false, code: 'failed', reason: `Stripe refused the code (${error})` };
  }
  const accountId = str(body, 'stripe_user_id');
  const scope = str(body, 'scope') ?? '';
  if (!accountId) return { ok: false, code: 'failed', reason: 'Stripe sent no account ID' };
  if (scope !== STRIPE_CONNECT_SCOPE)
    return { ok: false, code: 'wrong-scope', reason: `Stripe granted the scope "${scope}", not read_only` };
  return {
    ok: true,
    state: checked.payload,
    accountId,
    livemode: body.livemode === true,
    scope,
    credentials: { kind: 'connect', platformKey: input.config.platformKey, accountId },
  };
}
