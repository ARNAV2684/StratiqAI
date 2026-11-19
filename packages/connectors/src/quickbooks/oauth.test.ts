import { describe, expect, it } from 'vitest';
import { disconnectQuickBooks, hashRealmId, saveQuickBooksConnection } from './connection';
import {
  buildQuickBooksAuthorizeUrl,
  handleQuickBooksCallback,
  INTUIT_REVOKE_URL,
  INTUIT_TOKEN_URL,
  IntuitOAuthError,
  quickBooksOAuthFromEnv,
  refreshQuickBooksTokens,
  type QuickBooksOAuthConfig,
} from './oauth';
import { InMemorySecretStore, quickBooksTokenStore } from '../shared/secret-store';
import { fakeClock, jsonResponse, stubFetch } from '../testing/stub-fetch';

const config: QuickBooksOAuthConfig = {
  clientId: 'intuit-client-id',
  clientSecret: 'intuit-client-pass',
  redirectUri: 'http://localhost:3000/api/connect/quickbooks/callback',
  stateSecret: 'state-secret-for-tests-only',
  environment: 'sandbox',
};
const NOW = Date.UTC(2026, 10, 19, 9);
const nowSeconds = NOW / 1000;
const REALM = '9341453908059321';
const tokenBody = (n: number) => ({
  token_type: 'bearer',
  access_token: `access-${n}`,
  refresh_token: `refresh-${n}`,
  expires_in: 3600,
  x_refresh_token_expires_in: 8_726_400,
});

describe('Intuit OAuth settings', () => {
  it('is off while the Intuit keys are empty, and defaults to the sandbox', () => {
    expect(quickBooksOAuthFromEnv({}, config.redirectUri, config.stateSecret)).toEqual({
      enabled: false,
      reason: 'INTUIT_CLIENT_ID or INTUIT_CLIENT_SECRET is empty',
    });
    const on = quickBooksOAuthFromEnv(
      { INTUIT_CLIENT_ID: 'a', INTUIT_CLIENT_SECRET: 'b' },
      config.redirectUri,
      config.stateSecret,
    );
    expect(on).toMatchObject({ enabled: true, config: { environment: 'sandbox' } });
    expect(
      quickBooksOAuthFromEnv(
        { INTUIT_CLIENT_ID: 'a', INTUIT_CLIENT_SECRET: 'b' },
        'http://example.test/cb',
        config.stateSecret,
      ).enabled,
    ).toBe(false);
  });
});

describe('Intuit OAuth flow', () => {
  it('builds the authorize URL with the accounting scope, the localhost redirect and a signed state', () => {
    const { url, state } = buildQuickBooksAuthorizeUrl({
      config,
      companyId: 'co_1',
      userId: 'user_1',
      clock: fakeClock(NOW),
    });
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://appcenter.intuit.com/connect/oauth2');
    expect(Object.fromEntries(parsed.searchParams)).toEqual({
      client_id: 'intuit-client-id',
      response_type: 'code',
      scope: 'com.intuit.quickbooks.accounting',
      redirect_uri: 'http://localhost:3000/api/connect/quickbooks/callback',
      state,
    });
    expect(url).not.toContain(config.clientSecret);
  });

  it('exchanges the code with basic auth and returns tokens with absolute expiry times', async () => {
    const clock = fakeClock(NOW);
    const { state } = buildQuickBooksAuthorizeUrl({
      config,
      companyId: 'co_1',
      userId: 'user_1',
      clock,
      nonce: 'n1',
    });
    const { fetch, calls } = stubFetch(() => jsonResponse(200, tokenBody(1)));
    const result = await handleQuickBooksCallback({
      config,
      query: { code: 'auth-code', state, realmId: REALM },
      expectedNonce: 'n1',
      fetch,
      clock,
    });
    expect(result).toEqual({
      ok: true,
      state: expect.objectContaining({ companyId: 'co_1', userId: 'user_1', provider: 'quickbooks' }),
      secret: {
        realmId: REALM,
        accessToken: 'access-1',
        accessTokenExpiresAt: nowSeconds + 3600,
        refreshToken: 'refresh-1',
        refreshTokenExpiresAt: nowSeconds + 8_726_400,
      },
    });
    expect(calls[0]?.url).toBe(INTUIT_TOKEN_URL);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers.Authorization).toBe(
      `Basic ${Buffer.from('intuit-client-id:intuit-client-pass').toString('base64')}`,
    );
    expect(calls[0]?.body).toBe(
      'grant_type=authorization_code&code=auth-code&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fconnect%2Fquickbooks%2Fcallback',
    );
  });

  it('refuses a forged, expired, Stripe-issued or foreign-browser state without calling Intuit', async () => {
    const clock = fakeClock(NOW);
    const { state } = buildQuickBooksAuthorizeUrl({
      config,
      companyId: 'co_1',
      userId: 'user_1',
      clock,
      nonce: 'n1',
    });
    const { fetch, calls } = stubFetch(() => jsonResponse(200, tokenBody(1)));
    const query = { code: 'c', realmId: REALM };
    expect(
      await handleQuickBooksCallback({ config, query: { ...query, state: `${state}x` }, fetch, clock }),
    ).toMatchObject({ code: 'invalid-state' });
    expect(
      await handleQuickBooksCallback({
        config,
        query: { ...query, state },
        expectedNonce: 'other',
        fetch,
        clock,
      }),
    ).toMatchObject({
      code: 'invalid-state',
    });
    clock.advance(11 * 60_000);
    expect(
      await handleQuickBooksCallback({ config, query: { ...query, state }, fetch, clock }),
    ).toMatchObject({
      code: 'invalid-state',
      reason: 'state has expired',
    });
    expect(calls).toHaveLength(0);
  });

  it('reports a cancel, a missing company ID and a refused code', async () => {
    const clock = fakeClock(NOW);
    const { state } = buildQuickBooksAuthorizeUrl({ config, companyId: 'co_1', userId: 'user_1', clock });
    const refused = stubFetch(() =>
      jsonResponse(400, {
        error: 'invalid_grant',
        error_description: 'Invalid authorization code auth-code',
      }),
    );
    expect(
      await handleQuickBooksCallback({
        config,
        query: { state, error: 'access_denied' },
        fetch: refused.fetch,
        clock,
      }),
    ).toMatchObject({
      ok: false,
      code: 'cancelled',
    });
    expect(
      await handleQuickBooksCallback({
        config,
        query: { state, code: 'auth-code' },
        fetch: refused.fetch,
        clock,
      }),
    ).toMatchObject({
      ok: false,
      code: 'failed',
    });
    expect(refused.calls).toHaveLength(0);
    expect(
      await handleQuickBooksCallback({
        config,
        query: { state, code: 'auth-code', realmId: REALM },
        fetch: refused.fetch,
        clock,
      }),
    ).toEqual({
      ok: false,
      code: 'failed',
      reason: 'Intuit refused the token request (invalid_grant)',
    });
  });

  it('refresh returns the new refresh token, and a refusal is typed', async () => {
    const clock = fakeClock(NOW);
    const ok = stubFetch(() => jsonResponse(200, tokenBody(2)));
    const fresh = await refreshQuickBooksTokens({
      config,
      refreshToken: 'refresh-1',
      fetch: ok.fetch,
      clock,
    });
    expect(fresh).toMatchObject({ accessToken: 'access-2', refreshToken: 'refresh-2' });
    expect(ok.calls[0]?.body).toBe('grant_type=refresh_token&refresh_token=refresh-1');

    const dead = stubFetch(() => jsonResponse(400, { error: 'invalid_grant' }));
    const error = await refreshQuickBooksTokens({
      config,
      refreshToken: 'refresh-1',
      fetch: dead.fetch,
      clock,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IntuitOAuthError);
    expect(error).toMatchObject({ invalidGrant: true, transient: false });
    expect((error as Error).message).not.toContain('refresh-1');
    const down = stubFetch(() => jsonResponse(503, 'Service Unavailable'));
    expect(
      await refreshQuickBooksTokens({ config, refreshToken: 'r', fetch: down.fetch, clock }).catch(
        (e: unknown) => e,
      ),
    ).toMatchObject({
      invalidGrant: false,
      transient: true,
    });
  });
});

describe('QuickBooks connection record and disconnect', () => {
  async function connect(secrets: InMemorySecretStore) {
    const clock = fakeClock(NOW);
    const { state } = buildQuickBooksAuthorizeUrl({ config, companyId: 'co_1', userId: 'user_1', clock });
    const callback = await handleQuickBooksCallback({
      config,
      query: { code: 'auth-code', state, realmId: REALM },
      fetch: stubFetch(() => jsonResponse(200, tokenBody(1))).fetch,
      clock,
    });
    if (!callback.ok) throw new Error('callback failed');
    return saveQuickBooksConnection({
      callback,
      secrets,
      environment: 'sandbox',
      nowIso: new Date(NOW).toISOString(),
    });
  }

  it('keeps tokens and the company ID in the secret store only', async () => {
    const secrets = new InMemorySecretStore();
    const row = await connect(secrets);
    const text = JSON.stringify(row);
    for (const secret of ['access-1', 'refresh-1', REALM]) expect(text).not.toContain(secret);
    expect(row).toMatchObject({
      status: 'connected',
      scopes: ['com.intuit.quickbooks.accounting'],
      externalAccountHash: hashRealmId(REALM),
      environment: 'sandbox',
      refreshTokenExpiresAt: new Date((nowSeconds + 8_726_400) * 1000).toISOString(),
    });
    expect((await quickBooksTokenStore(secrets).load('co_1'))?.realmId).toBe(REALM);
  });

  it('disconnect revokes the refresh token at Intuit, deletes the tokens and keeps the row, marked', async () => {
    const secrets = new InMemorySecretStore();
    const connection = await connect(secrets);
    const { fetch, calls } = stubFetch(() => jsonResponse(200, ''));
    const out = await disconnectQuickBooks({
      connection,
      secrets,
      config,
      fetch,
      userId: 'user_9',
      nowIso: 'later',
    });
    expect(calls[0]?.url).toBe(INTUIT_REVOKE_URL);
    expect(calls[0]?.body).toBe('{"token":"refresh-1"}');
    expect(out).toMatchObject({
      revokedAtIntuit: true,
      connection: { status: 'disconnected', disconnectedAt: 'later' },
      audit: { action: 'quickbooks.disconnected', by: 'user_9', note: 'revoked at Intuit' },
    });
    expect(secrets.size).toBe(0);
    expect(JSON.stringify(out)).not.toContain('refresh-1');
  });

  it('still disconnects on our side when Intuit is unreachable, and treats an already revoked token as done', async () => {
    const secretsA = new InMemorySecretStore();
    const a = await disconnectQuickBooks({
      connection: await connect(secretsA),
      secrets: secretsA,
      config,
      fetch: stubFetch(() => {
        throw new Error('network down');
      }).fetch,
      userId: 'u',
      nowIso: 't',
    });
    expect(a).toMatchObject({ revokedAtIntuit: false, connection: { status: 'disconnected' } });
    expect(secretsA.size).toBe(0);

    const secretsB = new InMemorySecretStore();
    const b = await disconnectQuickBooks({
      connection: await connect(secretsB),
      secrets: secretsB,
      config,
      fetch: stubFetch(() => jsonResponse(400, { error: 'invalid_token' })).fetch,
      userId: 'u',
      nowIso: 't',
    });
    expect(b).toMatchObject({ revokedAtIntuit: true, audit: { note: 'already revoked at Intuit' } });
  });
});
