import { processLock, type KeyedLock } from '../shared/lock';
import { createOAuthState, verifyOAuthState, type OAuthStatePayload } from '../shared/oauth-state';
import type { StripeAppSecret, TokenStore, StripeConnectionSecret } from '../shared/secret-store';
import type { Clock, FetchLike } from '../shared/types';
import { isJsonObject, num, str } from '../shared/types';

/**
 * One-click Stripe through the StratiqAI **Stripe App** (OAuth), as set up by the owner's team on
 * 1 Dec 2026 (ADR-0103, replacing ADR-0022's Connect OAuth). The app lives on the separate account
 * "StratiqAI — Integrations"; its manifest asks for read permissions only.
 *
 * How it differs from Connect OAuth:
 * - the founder starts at the app's install link on marketplace.stripe.com;
 * - the code is swapped at `api.stripe.com/v1/oauth/token`, authenticated with the developer account's
 *   key for that link's mode (sandbox, test or live). A restricted key needs Write on "Connect OAuth";
 * - we receive an access token (about 1 hour) and a refresh token (1 year). **Every refresh returns a
 *   new refresh token and the old one stops working**, so the new pair is saved before it is used;
 * - reads use the access token itself as the API key.
 *
 * V1 reads sandbox and test-mode accounts only: a live link, a live key or a token Stripe marks
 * `livemode` is refused here.
 */
export const STRIPE_APP_TOKEN_URL = 'https://api.stripe.com/v1/oauth/token';
export const STRIPE_APP_AUTHORIZE_PREFIX = 'https://marketplace.stripe.com/oauth/v2/';
/** Stripe documents a 1-hour access token. Used when the response has no `expires_in`. */
export const STRIPE_APP_ACCESS_SECONDS = 3600;
/** Stripe documents a 1-year refresh token, renewed on every refresh. */
export const STRIPE_APP_REFRESH_SECONDS = 365 * 24 * 3600;

export type StripeAppMode = 'sandbox' | 'test';

export interface StripeAppConfig {
  mode: StripeAppMode;
  /** The app's install link for this mode, without its query (`…/oauth/v2/chnlink_…/authorize`). */
  authorizeUrl: string;
  /** The `ca_…` client ID of this mode's link. Not a secret. */
  clientId: string;
  /** The developer account's key for this mode. Server only; never logged. */
  tokenKey: string;
  /** Must be one of the app's `allowed_redirect_uris`. */
  redirectUri: string;
  /** Signs `state`. */
  stateSecret: string;
}

const TEST_KEY = /^(sk|rk)_test_/;

/** The flag and the settings, from an environment record. */
export function stripeAppFromEnv(
  env: Record<string, string | undefined>,
  redirectUri: string,
  stateSecret: string,
): { enabled: false; reason: string } | { enabled: true; config: StripeAppConfig } {
  if (env.STRIPE_APP_ENABLED !== 'true')
    return { enabled: false, reason: 'STRIPE_APP_ENABLED is not "true"' };
  const mode = env.STRIPE_APP_MODE ?? 'sandbox';
  if (mode !== 'sandbox' && mode !== 'test')
    return { enabled: false, reason: 'STRIPE_APP_MODE must be "sandbox" or "test" (V1 never reads live)' };
  const authorizeUrl = env.STRIPE_APP_AUTHORIZE_URL ?? '';
  if (!authorizeUrl.startsWith(STRIPE_APP_AUTHORIZE_PREFIX) || authorizeUrl.includes('?'))
    return { enabled: false, reason: 'STRIPE_APP_AUTHORIZE_URL is not a Stripe App install link' };
  const clientId = mode === 'sandbox' ? env.STRIPE_APP_CLIENT_ID_SANDBOX : env.STRIPE_APP_CLIENT_ID_TEST;
  const tokenKey = mode === 'sandbox' ? env.STRIPE_APP_SANDBOX_KEY : env.STRIPE_APP_TEST_KEY;
  if (!clientId?.startsWith('ca_')) return { enabled: false, reason: `the ${mode} client ID is empty` };
  if (!tokenKey) return { enabled: false, reason: `the ${mode} key is empty` };
  if (!TEST_KEY.test(tokenKey)) return { enabled: false, reason: `the ${mode} key is not a test-mode key` };
  return { enabled: true, config: { mode, authorizeUrl, clientId, tokenKey, redirectUri, stateSecret } };
}

/** Step 1: where to send the founder, and the `state` bound to their browser. */
export function buildStripeAppAuthorizeUrl(input: {
  config: StripeAppConfig;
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
    client_id: input.config.clientId,
    redirect_uri: input.config.redirectUri,
    state,
  });
  return { url: `${input.config.authorizeUrl}?${params.toString()}`, state };
}

/** A refusal from Stripe's token endpoint. Holds no token, code or key. */
export class StripeAppOAuthError extends Error {
  constructor(
    message: string,
    /** The grant (code or refresh token) is dead: the founder must connect again. */
    readonly invalidGrant: boolean,
  ) {
    super(message);
    this.name = 'StripeAppOAuthError';
  }
}

function basicAuth(key: string): string {
  return `Basic ${Buffer.from(`${key}:`).toString('base64')}`;
}

/** One call to the token endpoint; returns the stored shape. Shared by the callback and refresh. */
async function tokenRequest(input: {
  tokenKey: string;
  body: Record<string, string>;
  fetch: FetchLike;
  clock: Clock;
}): Promise<StripeAppSecret> {
  const response = await input.fetch(STRIPE_APP_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: basicAuth(input.tokenKey),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(input.body).toString(),
  });
  let body: unknown;
  try {
    body = JSON.parse(await response.text());
  } catch {
    body = null;
  }
  if (!response.ok || !isJsonObject(body)) {
    const error = str(body, 'error') ?? `HTTP ${response.status}`;
    throw new StripeAppOAuthError(`Stripe refused the request (${error})`, error === 'invalid_grant');
  }
  const accessToken = str(body, 'access_token');
  const refreshToken = str(body, 'refresh_token');
  const accountId = str(body, 'stripe_user_id');
  if (!accessToken || !refreshToken || !accountId)
    throw new StripeAppOAuthError('Stripe sent an incomplete token response', false);
  if (body.livemode === true)
    throw new StripeAppOAuthError('Stripe granted access to a live account; V1 reads test data only', false);
  if (!/^acct_[0-9A-Za-z]+$/.test(accountId))
    throw new StripeAppOAuthError('The connected Stripe account ID is not shaped like acct_…', false);
  const now = Math.floor(input.clock.now() / 1000);
  return {
    kind: 'app-oauth',
    accountId,
    accessToken,
    accessTokenExpiresAt: now + (num(body, 'expires_in') ?? STRIPE_APP_ACCESS_SECONDS),
    refreshToken,
    refreshTokenExpiresAt: now + STRIPE_APP_REFRESH_SECONDS,
    livemode: false,
  };
}

export type StripeAppCallbackResult =
  | { ok: true; state: OAuthStatePayload; secret: StripeAppSecret; scope: string }
  | {
      ok: false;
      code: 'cancelled' | 'invalid-state' | 'failed';
      /** Safe to log and show. */
      reason: string;
    };

/** Step 2: the callback. Checks `state` (and its nonce), then swaps the code for tokens. */
export async function handleStripeAppCallback(input: {
  config: StripeAppConfig;
  query: { code?: string | null; state?: string | null; error?: string | null };
  expectedNonce?: string;
  fetch: FetchLike;
  clock: Clock;
}): Promise<StripeAppCallbackResult> {
  const checked = verifyOAuthState({
    secret: input.config.stateSecret,
    state: input.query.state,
    provider: 'stripe',
    clock: input.clock,
  });
  if (!checked.ok) return { ok: false, code: 'invalid-state', reason: checked.reason };
  if (input.expectedNonce === undefined || input.expectedNonce !== checked.payload.nonce)
    return { ok: false, code: 'invalid-state', reason: 'state does not belong to this browser' };
  if (input.query.error)
    return input.query.error === 'access_denied'
      ? { ok: false, code: 'cancelled', reason: 'the founder did not approve access' }
      : { ok: false, code: 'failed', reason: `Stripe returned the error "${input.query.error}"` };
  if (!input.query.code) return { ok: false, code: 'failed', reason: 'the callback has no code' };
  try {
    const secret = await tokenRequest({
      tokenKey: input.config.tokenKey,
      body: { grant_type: 'authorization_code', code: input.query.code },
      fetch: input.fetch,
      clock: input.clock,
    });
    return { ok: true, state: checked.payload, secret, scope: 'stripe_apps' };
  } catch (e) {
    return {
      ok: false,
      code: 'failed',
      reason: e instanceof StripeAppOAuthError ? e.message : 'Stripe could not be reached',
    };
  }
}

/** Swap a refresh token for a new pair. The old refresh token stops working. */
export function refreshStripeAppTokens(input: {
  tokenKey: string;
  refreshToken: string;
  fetch: FetchLike;
  clock: Clock;
}): Promise<StripeAppSecret> {
  return tokenRequest({
    tokenKey: input.tokenKey,
    body: { grant_type: 'refresh_token', refresh_token: input.refreshToken },
    fetch: input.fetch,
    clock: input.clock,
  });
}

/** The connection can't be read any more until the founder connects again. */
export class StripeAppConnectionBrokenError extends Error {
  constructor(readonly why: string) {
    super(`Stripe needs to be reconnected (${why}).`);
    this.name = 'StripeAppConnectionBrokenError';
  }
}

/**
 * A fresh access token for a Stripe App connection. Refreshes a few minutes before expiry, under a lock
 * per company, re-reading the store once it holds the lock: if another worker refreshed meanwhile, its
 * token is used and Stripe is not called again (the old refresh token would already be dead).
 */
export async function freshStripeAppAccess(input: {
  companyId: string;
  tokens: TokenStore<StripeConnectionSecret>;
  tokenKey: string;
  fetch: FetchLike;
  clock: Clock;
  lock?: KeyedLock;
  /** Refresh this many seconds early. Default 300. */
  skewSeconds?: number;
  /** Called once when the approval is gone, so the caller can mark the connection. */
  onBroken?: (why: string) => void | Promise<void>;
}): Promise<{ accessToken: string; accountId: string }> {
  const skew = input.skewSeconds ?? 300;
  const now = () => Math.floor(input.clock.now() / 1000);
  const isFresh = (s: StripeAppSecret) => s.accessTokenExpiresAt - skew > now();
  const broken = async (why: string): Promise<never> => {
    await input.onBroken?.(why);
    throw new StripeAppConnectionBrokenError(why);
  };
  const load = async (): Promise<StripeAppSecret> => {
    const secret = await input.tokens.load(input.companyId);
    if (!secret || secret.kind !== 'app-oauth') return broken('Stripe is not connected through the app');
    return secret;
  };

  const first = await load();
  if (isFresh(first)) return { accessToken: first.accessToken, accountId: first.accountId };
  return (input.lock ?? processLock).withLock(`stripe-app-token:${input.companyId}`, async () => {
    const secret = await load();
    if (isFresh(secret)) return { accessToken: secret.accessToken, accountId: secret.accountId };
    if (secret.refreshTokenExpiresAt <= now()) return broken('the approval has expired');
    let fresh: StripeAppSecret;
    try {
      fresh = await refreshStripeAppTokens({
        tokenKey: input.tokenKey,
        refreshToken: secret.refreshToken,
        fetch: input.fetch,
        clock: input.clock,
      });
    } catch (e) {
      if (e instanceof StripeAppOAuthError && e.invalidGrant)
        return broken('the approval was withdrawn or has expired');
      throw e;
    }
    if (fresh.accountId !== secret.accountId) return broken('Stripe returned a different account');
    // Save first: the old refresh token is already dead.
    await input.tokens.save(input.companyId, fresh);
    return { accessToken: fresh.accessToken, accountId: fresh.accountId };
  });
}
