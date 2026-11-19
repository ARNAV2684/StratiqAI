import { createOAuthState, verifyOAuthState, type OAuthStatePayload } from '../shared/oauth-state';
import type { QuickBooksConnectionSecret } from '../shared/secret-store';
import { isJsonObject, num, str, type Clock, type FetchLike } from '../shared/types';

/**
 * Intuit OAuth 2.0 for QuickBooks Online (S7.1.1, S7.1.2, S7.1.4). Library half: the app's routes
 * call these helpers. Every request goes through an injected `fetch`, so tests never reach Intuit.
 *
 * Built from Intuit's published OAuth documentation; no Intuit developer app exists yet, so the live
 * round trip is blocked (see docs/runbooks/quickbooks.md).
 */
export const INTUIT_AUTHORIZE_URL = 'https://appcenter.intuit.com/connect/oauth2';
export const INTUIT_TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
export const INTUIT_REVOKE_URL = 'https://developer.api.intuit.com/v2/oauth2/tokens/revoke';
/** Read access to the accounting data. We never ask for payments or payroll scopes. */
export const INTUIT_ACCOUNTING_SCOPE = 'com.intuit.quickbooks.accounting';

export type QuickBooksEnvironment = 'sandbox' | 'production';

export interface QuickBooksOAuthConfig {
  clientId: string;
  clientSecret: string;
  /** Must be registered on the Intuit app. For the sandbox: `http://localhost:3000/api/connect/quickbooks/callback`. */
  redirectUri: string;
  /** Signs the `state` value. Any long random server-side secret. */
  stateSecret: string;
  environment: QuickBooksEnvironment;
}

/** The settings from an environment record the caller passes in. Off while the Intuit keys are empty. */
export function quickBooksOAuthFromEnv(
  env: Record<string, string | undefined>,
  redirectUri: string,
  stateSecret: string,
): { enabled: false; reason: string } | { enabled: true; config: QuickBooksOAuthConfig } {
  const clientId = env.INTUIT_CLIENT_ID;
  const clientSecret = env.INTUIT_CLIENT_SECRET;
  if (!clientId || !clientSecret)
    return { enabled: false, reason: 'INTUIT_CLIENT_ID or INTUIT_CLIENT_SECRET is empty' };
  const production = env.INTUIT_ENVIRONMENT === 'production';
  if (
    !production &&
    !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(redirectUri) &&
    !redirectUri.startsWith('https://')
  )
    return { enabled: false, reason: 'the redirect must be localhost or https' };
  return {
    enabled: true,
    config: {
      clientId,
      clientSecret,
      redirectUri,
      stateSecret,
      environment: production ? 'production' : 'sandbox',
    },
  };
}

const basicAuth = (config: Pick<QuickBooksOAuthConfig, 'clientId' | 'clientSecret'>): string =>
  `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`;

/** Step 1: where to send the founder. Returns the URL and the signed state. */
export function buildQuickBooksAuthorizeUrl(input: {
  config: QuickBooksOAuthConfig;
  companyId: string;
  userId: string;
  clock: Clock;
  nonce?: string;
}): { url: string; state: string } {
  const state = createOAuthState({
    secret: input.config.stateSecret,
    provider: 'quickbooks',
    companyId: input.companyId,
    userId: input.userId,
    clock: input.clock,
    nonce: input.nonce,
  });
  const params = new URLSearchParams({
    client_id: input.config.clientId,
    response_type: 'code',
    scope: INTUIT_ACCOUNTING_SCOPE,
    redirect_uri: input.config.redirectUri,
    state,
  });
  return { url: `${INTUIT_AUTHORIZE_URL}?${params.toString()}`, state };
}

/** Intuit refused a token request. `invalidGrant` means the code or refresh token is dead for good. */
export class IntuitOAuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message);
    this.name = 'IntuitOAuthError';
  }
  get invalidGrant(): boolean {
    return this.code === 'invalid_grant';
  }
  /** Worth another try later: Intuit was down or throttling. */
  get transient(): boolean {
    return this.status === 429 || this.status >= 500;
  }
}

/** The tokens from Intuit, with expiry turned into absolute times. */
export type IntuitTokens = Omit<QuickBooksConnectionSecret, 'realmId'>;

async function tokenRequest(
  config: QuickBooksOAuthConfig,
  fetch: FetchLike,
  clock: Clock,
  form: Record<string, string>,
): Promise<IntuitTokens> {
  const issuedAt = Math.floor(clock.now() / 1000);
  const response = await fetch(INTUIT_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: basicAuth(config),
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(form).toString(),
  });
  let body: unknown;
  try {
    body = JSON.parse(await response.text());
  } catch {
    body = null;
  }
  const accessToken = str(body, 'access_token');
  const refreshToken = str(body, 'refresh_token');
  const expiresIn = num(body, 'expires_in');
  const refreshExpiresIn = num(body, 'x_refresh_token_expires_in');
  if (!response.ok || !isJsonObject(body) || !accessToken || !refreshToken || expiresIn === null) {
    const code = str(body, 'error');
    // Intuit's description can quote the token it refused; only the short code is kept.
    throw new IntuitOAuthError(
      `Intuit refused the token request (${code ?? `HTTP ${response.status}`})`,
      response.status,
      code,
    );
  }
  return {
    accessToken,
    accessTokenExpiresAt: issuedAt + expiresIn,
    refreshToken,
    // Intuit says 100 days. If the field is ever missing, assume that.
    refreshTokenExpiresAt: issuedAt + (refreshExpiresIn ?? 100 * 24 * 3600),
  };
}

export type QuickBooksCallbackResult =
  | {
      ok: true;
      state: OAuthStatePayload;
      /** Everything here goes to the secret store only: the tokens and the company ID (realm). */
      secret: QuickBooksConnectionSecret;
    }
  | {
      ok: false;
      code: 'cancelled' | 'invalid-state' | 'failed';
      /** Safe to log and show. */
      reason: string;
    };

/** Step 2: the callback. Checks `state`, then swaps the one-time `code` for tokens. */
export async function handleQuickBooksCallback(input: {
  config: QuickBooksOAuthConfig;
  query: { code?: string | null; state?: string | null; realmId?: string | null; error?: string | null };
  /** The nonce bound to the browser when the flow started (cookie). Compared when given. */
  expectedNonce?: string;
  fetch: FetchLike;
  clock: Clock;
}): Promise<QuickBooksCallbackResult> {
  const checked = verifyOAuthState({
    secret: input.config.stateSecret,
    state: input.query.state,
    provider: 'quickbooks',
    clock: input.clock,
  });
  if (!checked.ok) return { ok: false, code: 'invalid-state', reason: checked.reason };
  if (input.expectedNonce !== undefined && input.expectedNonce !== checked.payload.nonce)
    return { ok: false, code: 'invalid-state', reason: 'state does not belong to this browser' };
  if (input.query.error)
    return input.query.error === 'access_denied'
      ? { ok: false, code: 'cancelled', reason: 'the founder did not approve access' }
      : { ok: false, code: 'failed', reason: `Intuit returned the error "${input.query.error}"` };
  if (!input.query.code || !input.query.realmId)
    return { ok: false, code: 'failed', reason: 'the callback has no code or no company ID' };
  if (!/^\d{6,25}$/.test(input.query.realmId))
    return { ok: false, code: 'failed', reason: 'the company ID is not a QuickBooks realm ID' };
  try {
    const tokens = await tokenRequest(input.config, input.fetch, input.clock, {
      grant_type: 'authorization_code',
      code: input.query.code,
      redirect_uri: input.config.redirectUri,
    });
    return { ok: true, state: checked.payload, secret: { realmId: input.query.realmId, ...tokens } };
  } catch (e) {
    if (e instanceof IntuitOAuthError) return { ok: false, code: 'failed', reason: e.message };
    return { ok: false, code: 'failed', reason: 'Intuit could not be reached' };
  }
}

/** Swap a refresh token for a new access token **and a new refresh token**. The caller must store both. */
export function refreshQuickBooksTokens(input: {
  config: QuickBooksOAuthConfig;
  refreshToken: string;
  fetch: FetchLike;
  clock: Clock;
}): Promise<IntuitTokens> {
  return tokenRequest(input.config, input.fetch, input.clock, {
    grant_type: 'refresh_token',
    refresh_token: input.refreshToken,
  });
}

/** Revoke our access at Intuit. Revoking the refresh token also kills its access tokens. */
export async function revokeQuickBooksToken(input: {
  config: Pick<QuickBooksOAuthConfig, 'clientId' | 'clientSecret'>;
  refreshToken: string;
  fetch: FetchLike;
}): Promise<{ ok: true; alreadyRevoked: boolean } | { ok: false; reason: string }> {
  const response = await input.fetch(INTUIT_REVOKE_URL, {
    method: 'POST',
    headers: {
      Authorization: basicAuth(input.config),
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token: input.refreshToken }),
  });
  if (response.ok) return { ok: true, alreadyRevoked: false };
  // Intuit answers 400 for a token that is already revoked or expired: nothing is left to revoke.
  if (response.status === 400) return { ok: true, alreadyRevoked: true };
  return { ok: false, reason: `Intuit refused to revoke access (HTTP ${response.status})` };
}
