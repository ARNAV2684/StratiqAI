import { createOAuthState, verifyOAuthState, type OAuthStatePayload } from '../shared/oauth-state';
import type { QuickBooksConnectionSecret } from '../shared/secret-store';
import { isJsonObject, num, str, type Clock, type FetchLike } from '../shared/types';

/**
 * Intuit OAuth 2.0 for QuickBooks Online (S7.1.1, S7.1.2, S7.1.4). Library half: the app's routes
 * call these helpers. Every request goes through an injected `fetch`, so tests never reach Intuit.
 *
 * Built from Intuit's published OAuth documentation and live on the Intuit app's development keys since
 * 29 Nov 2026; the production keys sit beside them behind a switch (ADR-0108, docs/runbooks/quickbooks.md).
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

/**
 * Both of Intuit's key pairs, side by side (ADR-0108). Intuit gives an app two pairs: the
 * **development** keys reach only Intuit's sandbox companies, the **production** keys only real
 * QuickBooks companies. Each connection remembers which it was made with, and every later call for it
 * (token refresh, reads, revoke) uses that same pair.
 */
export interface QuickBooksOAuthSettings {
  /** The development keys (`INTUIT_CLIENT_ID`, `INTUIT_CLIENT_SECRET`). Null when not set. */
  sandbox: QuickBooksOAuthConfig | null;
  /**
   * The production keys (`INTUIT_PROD_CLIENT_ID`, `INTUIT_PROD_CLIENT_SECRET`). Null unless they are
   * set **and** `INTUIT_ALLOW_PRODUCTION` is "true": that one switch turns real companies on and off.
   */
  production: QuickBooksOAuthConfig | null;
  /** Where "Connect to QuickBooks" goes by default: `INTUIT_ENVIRONMENT=production`, else the sandbox. */
  connectEnvironment: QuickBooksEnvironment;
  /** Why each environment is off, in words safe to log and show (never a key). */
  off: Partial<Record<QuickBooksEnvironment, string>>;
}

const LOCAL_REDIRECT = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//;

/** Both key pairs from an environment record the caller passes in. */
export function quickBooksOAuthSettingsFromEnv(
  env: Record<string, string | undefined>,
  redirectUri: string,
  stateSecret: string,
): QuickBooksOAuthSettings {
  const off: QuickBooksOAuthSettings['off'] = {};
  let sandbox: QuickBooksOAuthConfig | null = null;
  if (!env.INTUIT_CLIENT_ID || !env.INTUIT_CLIENT_SECRET)
    off.sandbox = 'INTUIT_CLIENT_ID or INTUIT_CLIENT_SECRET is empty';
  else if (!LOCAL_REDIRECT.test(redirectUri) && !redirectUri.startsWith('https://'))
    off.sandbox = 'the redirect must be localhost or https';
  else
    sandbox = {
      clientId: env.INTUIT_CLIENT_ID,
      clientSecret: env.INTUIT_CLIENT_SECRET,
      redirectUri,
      stateSecret,
      environment: 'sandbox',
    };

  let production: QuickBooksOAuthConfig | null = null;
  if (env.INTUIT_ALLOW_PRODUCTION !== 'true')
    off.production = 'real QuickBooks companies are off (INTUIT_ALLOW_PRODUCTION is not "true")';
  else if (!env.INTUIT_PROD_CLIENT_ID || !env.INTUIT_PROD_CLIENT_SECRET)
    off.production = 'INTUIT_PROD_CLIENT_ID or INTUIT_PROD_CLIENT_SECRET is empty';
  // Intuit takes only HTTPS redirects for production keys.
  else if (!redirectUri.startsWith('https://')) off.production = 'production needs an https redirect';
  else
    production = {
      clientId: env.INTUIT_PROD_CLIENT_ID,
      clientSecret: env.INTUIT_PROD_CLIENT_SECRET,
      redirectUri,
      stateSecret,
      environment: 'production',
    };

  return {
    sandbox,
    production,
    connectEnvironment: env.INTUIT_ENVIRONMENT === 'production' ? 'production' : 'sandbox',
    off,
  };
}

/** One environment's settings, or why it is off. */
export function quickBooksConfigFor(
  settings: QuickBooksOAuthSettings,
  environment: QuickBooksEnvironment = settings.connectEnvironment,
): { enabled: false; reason: string } | { enabled: true; config: QuickBooksOAuthConfig } {
  const config = settings[environment];
  return config
    ? { enabled: true, config }
    : { enabled: false, reason: settings.off[environment] ?? `the ${environment} keys are not set` };
}

/** The settings "Connect to QuickBooks" uses by default. Off while that environment's keys are empty. */
export function quickBooksOAuthFromEnv(
  env: Record<string, string | undefined>,
  redirectUri: string,
  stateSecret: string,
): { enabled: false; reason: string } | { enabled: true; config: QuickBooksOAuthConfig } {
  return quickBooksConfigFor(quickBooksOAuthSettingsFromEnv(env, redirectUri, stateSecret));
}

/**
 * The key pair for one environment, for revoking access only. Unlike the settings above it ignores
 * `INTUIT_ALLOW_PRODUCTION`: turning real companies off must never stop a founder from disconnecting.
 */
export function intuitKeysFromEnv(
  env: Record<string, string | undefined>,
  environment: QuickBooksEnvironment,
): Pick<QuickBooksOAuthConfig, 'clientId' | 'clientSecret'> | null {
  const clientId = environment === 'production' ? env.INTUIT_PROD_CLIENT_ID : env.INTUIT_CLIENT_ID;
  const clientSecret =
    environment === 'production' ? env.INTUIT_PROD_CLIENT_SECRET : env.INTUIT_CLIENT_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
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
    environment: input.config.environment,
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
      /** Which key pair made the connection: every later call for it uses the same pair (ADR-0108). */
      environment: QuickBooksEnvironment;
      /** Everything here goes to the secret store only: the tokens and the company ID (realm). */
      secret: QuickBooksConnectionSecret;
    }
  | {
      ok: false;
      code: 'cancelled' | 'invalid-state' | 'failed';
      /** Safe to log and show. */
      reason: string;
    };

/**
 * Step 2: the callback. Checks `state`, then swaps the one-time `code` for tokens with the key pair
 * the state names (the flow's own environment; a state without one means `config`'s).
 */
export async function handleQuickBooksCallback(input: {
  /** Checks the state (its secret) and, when `configFor` is absent, swaps the code. */
  config: QuickBooksOAuthConfig;
  /** The settings for the environment the state names; null when that environment is off. */
  configFor?: (environment: QuickBooksEnvironment) => QuickBooksOAuthConfig | null;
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
  const environment = checked.payload.environment ?? input.config.environment;
  const config = input.configFor
    ? input.configFor(environment)
    : input.config.environment === environment
      ? input.config
      : null;
  if (!config)
    return {
      ok: false,
      code: 'failed',
      reason: `QuickBooks ${environment} connections are off on this server`,
    };
  try {
    const tokens = await tokenRequest(config, input.fetch, input.clock, {
      grant_type: 'authorization_code',
      code: input.query.code,
      redirect_uri: config.redirectUri,
    });
    return {
      ok: true,
      state: checked.payload,
      environment,
      secret: { realmId: input.query.realmId, ...tokens },
    };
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
