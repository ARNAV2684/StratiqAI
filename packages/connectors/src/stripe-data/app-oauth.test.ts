import { describe, expect, it } from 'vitest';
import { InMemoryLock } from '../shared/lock';
import { createOAuthState } from '../shared/oauth-state';
import { InMemorySecretStore, stripeTokenStore, type StripeAppSecret } from '../shared/secret-store';
import { fakeClock, fakeLiveKey, fakeTestKey, jsonResponse, stubFetch } from '../testing/stub-fetch';
import {
  buildStripeAppAuthorizeUrl,
  freshStripeAppAccess,
  handleStripeAppCallback,
  stripeAppFromEnv,
  StripeAppConnectionBrokenError,
  STRIPE_APP_TOKEN_URL,
  type StripeAppConfig,
} from './app-oauth';
import { loadStripeCredentials, saveStripeAppConnection } from './connection';
import { assertTestModeCredentials, authHeaders } from './credentials';
import { disconnectStripe } from './disconnect';

const AUTHORIZE = 'https://marketplace.stripe.com/oauth/v2/chnlink_test/authorize';
const REDIRECT = 'http://localhost:3000/api/connect/stripe/callback';
const config: StripeAppConfig = {
  mode: 'sandbox',
  authorizeUrl: AUTHORIZE,
  clientId: 'ca_sandboxclient',
  tokenKey: fakeTestKey('rk'),
  redirectUri: REDIRECT,
  stateSecret: 'state-secret-for-tests-only',
  allowLive: false,
};
const T0 = Date.UTC(2026, 11, 15, 9, 0, 0);
const tokenBody = (n: number, extra: Record<string, unknown> = {}) => ({
  access_token: `app-access-${n}`,
  refresh_token: `app-refresh-${n}`,
  stripe_user_id: 'acct_1Founder',
  livemode: false,
  scope: 'stripe_apps',
  token_type: 'bearer',
  ...extra,
});

function stateFor(clock: { now(): number }, nonce = 'nonce-1') {
  return createOAuthState({
    secret: config.stateSecret,
    provider: 'stripe',
    companyId: 'co-1',
    userId: 'user-1',
    clock,
    nonce,
  });
}

describe('Stripe App settings from the environment', () => {
  const env = {
    STRIPE_APP_ENABLED: 'true',
    STRIPE_APP_MODE: 'sandbox',
    STRIPE_APP_AUTHORIZE_URL: AUTHORIZE,
    STRIPE_APP_CLIENT_ID_SANDBOX: 'ca_sandboxclient',
    STRIPE_APP_SANDBOX_KEY: fakeTestKey('rk'),
  };

  it('is on only with the flag, a sandbox or test mode, an install link, a client ID and a test key', () => {
    expect(stripeAppFromEnv(env, REDIRECT, 's').enabled).toBe(true);
    expect(stripeAppFromEnv({ ...env, STRIPE_APP_ENABLED: undefined }, REDIRECT, 's').enabled).toBe(false);
    expect(stripeAppFromEnv({ ...env, STRIPE_APP_MODE: 'live' }, REDIRECT, 's').enabled).toBe(false);
    expect(stripeAppFromEnv({ ...env, STRIPE_APP_SANDBOX_KEY: fakeLiveKey() }, REDIRECT, 's').enabled).toBe(
      false,
    );
    expect(
      stripeAppFromEnv({ ...env, STRIPE_APP_AUTHORIZE_URL: 'https://evil.example/authorize' }, REDIRECT, 's')
        .enabled,
    ).toBe(false);
    // test mode reads its own client ID and key
    expect(stripeAppFromEnv({ ...env, STRIPE_APP_MODE: 'test' }, REDIRECT, 's').enabled).toBe(false);
  });

  it('never puts the key in a reason', () => {
    const result = stripeAppFromEnv({ ...env, STRIPE_APP_SANDBOX_KEY: fakeLiveKey() }, REDIRECT, 's');
    expect(result.enabled).toBe(false);
    if (!result.enabled) expect(result.reason).not.toContain(fakeLiveKey());
  });
});

describe('Stripe App one-click', () => {
  it('sends the founder to the install link with the client ID, redirect and a signed state', () => {
    const clock = fakeClock(T0);
    const { url, state } = buildStripeAppAuthorizeUrl({
      config,
      companyId: 'co-1',
      userId: 'user-1',
      clock,
      nonce: 'n',
    });
    const parsed = new URL(url);
    expect(`${parsed.origin}${parsed.pathname}`).toBe(AUTHORIZE);
    expect(parsed.searchParams.get('client_id')).toBe('ca_sandboxclient');
    expect(parsed.searchParams.get('redirect_uri')).toBe(REDIRECT);
    expect(parsed.searchParams.get('state')).toBe(state);
    expect(url).not.toContain(config.tokenKey);
  });

  it('swaps the code at api.stripe.com with the mode key and keeps both tokens', async () => {
    const clock = fakeClock(T0);
    const { fetch, calls } = stubFetch(() => jsonResponse(200, tokenBody(1)));
    const result = await handleStripeAppCallback({
      config,
      query: { code: 'ac_123', state: stateFor(clock) },
      expectedNonce: 'nonce-1',
      fetch,
      clock,
    });
    expect(result.ok).toBe(true);
    expect(calls[0]?.url).toBe(STRIPE_APP_TOKEN_URL);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers.Authorization).toBe(
      `Basic ${Buffer.from(`${config.tokenKey}:`).toString('base64')}`,
    );
    expect(calls[0]?.body).toBe('grant_type=authorization_code&code=ac_123');
    if (!result.ok) return;
    expect(result.secret).toEqual({
      kind: 'app-oauth',
      accountId: 'acct_1Founder',
      accessToken: 'app-access-1',
      accessTokenExpiresAt: T0 / 1000 + 3600,
      refreshToken: 'app-refresh-1',
      refreshTokenExpiresAt: T0 / 1000 + 365 * 24 * 3600,
      livemode: false,
    });
  });

  it('refuses a live account, a missing or wrong nonce, a cancel, and a refused code', async () => {
    const clock = fakeClock(T0);
    const live = stubFetch(() => jsonResponse(200, tokenBody(1, { livemode: true })));
    const r1 = await handleStripeAppCallback({
      config,
      query: { code: 'ac', state: stateFor(clock) },
      expectedNonce: 'nonce-1',
      fetch: live.fetch,
      clock,
    });
    expect(r1).toMatchObject({ ok: false, code: 'failed' });

    const never = stubFetch(() => {
      throw new Error('must not call Stripe');
    });
    for (const expectedNonce of [undefined, 'another-browser'])
      expect(
        await handleStripeAppCallback({
          config,
          query: { code: 'ac', state: stateFor(clock) },
          expectedNonce,
          fetch: never.fetch,
          clock,
        }),
      ).toMatchObject({ ok: false, code: 'invalid-state' });
    expect(
      await handleStripeAppCallback({
        config,
        query: { error: 'access_denied', state: stateFor(clock) },
        expectedNonce: 'nonce-1',
        fetch: never.fetch,
        clock,
      }),
    ).toMatchObject({ ok: false, code: 'cancelled' });

    const refused = stubFetch(() => jsonResponse(400, { error: 'invalid_grant' }));
    const r2 = await handleStripeAppCallback({
      config,
      query: { code: 'ac_old', state: stateFor(clock) },
      expectedNonce: 'nonce-1',
      fetch: refused.fetch,
      clock,
    });
    expect(r2).toMatchObject({ ok: false, code: 'failed' });
    if (!r2.ok) expect(r2.reason).not.toContain('ac_old');
  });
});

describe('Stripe App tokens stay fresh', () => {
  async function connected(clock: { now(): number }) {
    const secrets = new InMemorySecretStore();
    const { fetch } = stubFetch(() => jsonResponse(200, tokenBody(1)));
    const callback = await handleStripeAppCallback({
      config,
      query: { code: 'ac', state: stateFor(clock) },
      expectedNonce: 'nonce-1',
      fetch,
      clock,
    });
    if (!callback.ok) throw new Error('callback failed');
    const record = await saveStripeAppConnection({ callback, secrets, nowIso: new Date(T0).toISOString() });
    return { secrets, record };
  }

  it('saves a connection with only a fingerprint in the row, stored as app-oauth', async () => {
    const clock = fakeClock(T0);
    const { record } = await connected(clock);
    expect(record.method).toBe('app-oauth');
    expect(JSON.stringify(record)).not.toContain('acct_1Founder');
    expect(JSON.stringify(record)).not.toContain('app-access-1');
  });

  it('uses the stored token while fresh, and reads with it as the API key', async () => {
    const clock = fakeClock(T0);
    const { secrets } = await connected(clock);
    const never = stubFetch(() => {
      throw new Error('must not refresh');
    });
    const credentials = await loadStripeCredentials({
      companyId: 'co-1',
      secrets,
      app: { tokenKey: config.tokenKey, fetch: never.fetch, clock },
    });
    expect(credentials).toEqual({
      kind: 'app-oauth',
      accessToken: 'app-access-1',
      accountId: 'acct_1Founder',
      livemode: false,
      liveAllowed: false,
    });
    if (!credentials) return;
    expect(authHeaders(credentials)).toEqual({ Authorization: 'Bearer app-access-1' });
    expect(() => assertTestModeCredentials(credentials)).not.toThrow();
  });

  it('refreshes near expiry and saves the new refresh token before using it', async () => {
    const clock = fakeClock(T0);
    const { secrets } = await connected(clock);
    clock.advance(58 * 60_000); // 2 minutes before expiry: inside the 5-minute margin
    const { fetch, calls } = stubFetch(() => jsonResponse(200, tokenBody(2)));
    const access = await freshStripeAppAccess({
      companyId: 'co-1',
      tokens: stripeTokenStore(secrets),
      tokenKey: config.tokenKey,
      fetch,
      clock,
    });
    expect(access.accessToken).toBe('app-access-2');
    expect(calls[0]?.body).toBe('grant_type=refresh_token&refresh_token=app-refresh-1');
    const stored = (await stripeTokenStore(secrets).load('co-1')) as StripeAppSecret;
    expect(stored.refreshToken).toBe('app-refresh-2');
  });

  it('refreshes once when two readers ask at the same time', async () => {
    const clock = fakeClock(T0);
    const { secrets } = await connected(clock);
    clock.advance(2 * 3600_000);
    let n = 1;
    const { fetch, calls } = stubFetch(() => jsonResponse(200, tokenBody(++n)));
    const lock = new InMemoryLock();
    const ask = () =>
      freshStripeAppAccess({
        companyId: 'co-1',
        tokens: stripeTokenStore(secrets),
        tokenKey: config.tokenKey,
        fetch,
        clock,
        lock,
      });
    const [a, b] = await Promise.all([ask(), ask()]);
    expect(calls).toHaveLength(1);
    expect(a.accessToken).toBe(b.accessToken);
  });

  it('marks the connection broken when Stripe says the approval is gone', async () => {
    const clock = fakeClock(T0);
    const { secrets } = await connected(clock);
    clock.advance(2 * 3600_000);
    const { fetch } = stubFetch(() => jsonResponse(400, { error: 'invalid_grant' }));
    const broken: string[] = [];
    await expect(
      loadStripeCredentials({
        companyId: 'co-1',
        secrets,
        app: { tokenKey: config.tokenKey, fetch, clock, onBroken: (id) => void broken.push(id) },
      }),
    ).rejects.toBeInstanceOf(StripeAppConnectionBrokenError);
    expect(broken).toEqual(['co-1']);
  });

  it('a passing outage is not "broken"', async () => {
    const clock = fakeClock(T0);
    const { secrets } = await connected(clock);
    clock.advance(2 * 3600_000);
    const { fetch } = stubFetch(() => jsonResponse(503, { error: 'api_error' }));
    const broken: string[] = [];
    await expect(
      freshStripeAppAccess({
        companyId: 'co-1',
        tokens: stripeTokenStore(secrets),
        tokenKey: config.tokenKey,
        fetch,
        clock,
        onBroken: (why) => void broken.push(why),
      }),
    ).rejects.not.toBeInstanceOf(StripeAppConnectionBrokenError);
    expect(broken).toEqual([]);
  });

  it('a wrong app key, as while it is being replaced, never asks the founder to reconnect (SEC5.D)', async () => {
    const clock = fakeClock(T0);
    const { secrets } = await connected(clock);
    clock.advance(2 * 3600_000);
    let wrong = true;
    const { fetch } = stubFetch(() =>
      wrong
        ? jsonResponse(401, { error: { type: 'invalid_request_error' } })
        : jsonResponse(200, tokenBody(2)),
    );
    const broken: string[] = [];
    const ask = () =>
      freshStripeAppAccess({
        companyId: 'co-1',
        tokens: stripeTokenStore(secrets),
        tokenKey: config.tokenKey,
        fetch,
        clock,
        onBroken: (why) => void broken.push(why),
      });
    await expect(ask()).rejects.not.toBeInstanceOf(StripeAppConnectionBrokenError);
    expect(broken).toEqual([]);
    wrong = false;
    expect((await ask()).accessToken).toBe('app-access-2');
  });

  it('disconnect deletes the tokens and says the founder uninstalls the app in Stripe', async () => {
    const clock = fakeClock(T0);
    const { secrets, record } = await connected(clock);
    const never = stubFetch(() => {
      throw new Error('no revoke call is documented for app tokens');
    });
    const outcome = await disconnectStripe({
      connection: record,
      secrets,
      fetch: never.fetch,
      userId: 'user-1',
      nowIso: new Date(T0).toISOString(),
    });
    expect(outcome.connection.status).toBe('disconnected');
    expect(outcome.audit.note).toMatch(/uninstalls the StratiqAI app/);
    expect(await stripeTokenStore(secrets).load('co-1')).toBeNull();
  });
});

describe('Live Stripe only behind STRIPE_APP_ALLOW_LIVE (Arnav, 17 Dec 2026)', () => {
  const liveKey = `rk_live_${'y'.repeat(24)}`;
  const liveEnv = {
    STRIPE_APP_ENABLED: 'true',
    STRIPE_APP_MODE: 'live',
    STRIPE_APP_AUTHORIZE_URL: AUTHORIZE,
    STRIPE_APP_CLIENT_ID_LIVE: 'ca_liveclient',
    STRIPE_APP_LIVE_KEY: liveKey,
  };
  const liveConfig: StripeAppConfig = {
    ...config,
    mode: 'live',
    clientId: 'ca_liveclient',
    tokenKey: liveKey,
    allowLive: true,
  };

  it('live mode is on only with the switch and a live key', () => {
    expect(stripeAppFromEnv(liveEnv, REDIRECT, 's').enabled).toBe(false);
    const on = stripeAppFromEnv({ ...liveEnv, STRIPE_APP_ALLOW_LIVE: 'true' }, REDIRECT, 's');
    expect(on.enabled && on.config.mode === 'live' && on.config.allowLive).toBe(true);
    expect(
      stripeAppFromEnv(
        { ...liveEnv, STRIPE_APP_ALLOW_LIVE: 'true', STRIPE_APP_LIVE_KEY: fakeTestKey('rk') },
        REDIRECT,
        's',
      ).enabled,
    ).toBe(false);
    const off = stripeAppFromEnv(
      { ...liveEnv, STRIPE_APP_ALLOW_LIVE: 'true', STRIPE_APP_LIVE_KEY: 'sk_live_short' },
      REDIRECT,
      's',
    );
    if (!off.enabled) expect(off.reason).not.toContain('sk_live_short');
  });

  async function liveConnection(clock: { now(): number }) {
    const secrets = new InMemorySecretStore();
    const { fetch, calls } = stubFetch(() => jsonResponse(200, tokenBody(1, { livemode: true })));
    const callback = await handleStripeAppCallback({
      config: liveConfig,
      query: { code: 'ac', state: stateFor(clock) },
      expectedNonce: 'nonce-1',
      fetch,
      clock,
    });
    return { secrets, callback, calls };
  }

  it('the live link swaps with the live key and stores a live connection', async () => {
    const clock = fakeClock(T0);
    const { secrets, callback, calls } = await liveConnection(clock);
    expect(callback.ok).toBe(true);
    if (!callback.ok) return;
    expect(calls[0]?.headers.Authorization).toBe(`Basic ${Buffer.from(`${liveKey}:`).toString('base64')}`);
    const record = await saveStripeAppConnection({ callback, secrets, nowIso: new Date(T0).toISOString() });
    expect(record.livemode).toBe(true);
    const credentials = await loadStripeCredentials({
      companyId: 'co-1',
      secrets,
      app: { tokenKey: liveKey, allowLive: true, fetch: stubFetch(() => jsonResponse(500, {})).fetch, clock },
    });
    expect(credentials).toMatchObject({ kind: 'app-oauth', livemode: true, liveAllowed: true });
    if (credentials) expect(() => assertTestModeCredentials(credentials)).not.toThrow();
  });

  it('switching live off pauses a live connection without marking it broken', async () => {
    const clock = fakeClock(T0);
    const { secrets, callback } = await liveConnection(clock);
    if (!callback.ok) throw new Error('callback failed');
    await saveStripeAppConnection({ callback, secrets, nowIso: new Date(T0).toISOString() });
    let brokenCalls = 0;
    await expect(
      loadStripeCredentials({
        companyId: 'co-1',
        secrets,
        app: {
          tokenKey: config.tokenKey,
          fetch: stubFetch(() => jsonResponse(500, {})).fetch,
          clock,
          onBroken: () => {
            brokenCalls++;
          },
        },
      }),
    ).rejects.toThrow(/live Stripe is switched off/);
    expect(brokenCalls).toBe(0);
  });

  it('a live token is refused on a sandbox or test link, and by the read guard without the switch', async () => {
    const clock = fakeClock(T0);
    const { fetch } = stubFetch(() => jsonResponse(200, tokenBody(1, { livemode: true })));
    const refused = await handleStripeAppCallback({
      config: { ...config, allowLive: true },
      query: { code: 'ac', state: stateFor(clock) },
      expectedNonce: 'nonce-1',
      fetch,
      clock,
    });
    expect(refused).toMatchObject({ ok: false, code: 'failed' });
    expect(() =>
      assertTestModeCredentials({
        kind: 'app-oauth',
        accessToken: 'a',
        accountId: 'acct_1Founder',
        livemode: true,
      }),
    ).toThrow(/live/);
    expect(() =>
      assertTestModeCredentials({
        kind: 'app-oauth',
        accessToken: fakeLiveKey(),
        accountId: 'acct_1Founder',
        livemode: false,
        liveAllowed: true,
      }),
    ).toThrow(/live/);
  });
});
