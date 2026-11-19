import { describe, expect, it } from 'vitest';
import {
  buildStripeAuthorizeUrl,
  handleStripeCallback,
  stripeConnectFromEnv,
  STRIPE_CONNECT_TOKEN_URL,
  type StripeConnectConfig,
} from './connect-oauth';
import { apiKeyOf, assertTestModeCredentials, authHeaders } from './credentials';
import { fakeClock, fakeLiveKey, fakeTestKey, jsonResponse, stubFetch } from '../testing/stub-fetch';

const config: StripeConnectConfig = {
  clientId: 'ca_testclient',
  platformKey: fakeTestKey(),
  redirectUri: 'http://localhost:3000/api/connect/stripe/callback',
  stateSecret: 'state-secret-for-tests-only',
};

describe('StripeCredentials', () => {
  it('sends the direct key, or the platform key plus the Stripe-Account header', () => {
    expect(authHeaders({ kind: 'direct-key', key: fakeTestKey('rk') })).toEqual({
      Authorization: `Bearer ${fakeTestKey('rk')}`,
    });
    expect(authHeaders({ kind: 'connect', platformKey: fakeTestKey(), accountId: 'acct_1AbC' })).toEqual({
      Authorization: `Bearer ${fakeTestKey()}`,
      'Stripe-Account': 'acct_1AbC',
    });
    expect(apiKeyOf({ kind: 'connect', platformKey: fakeTestKey(), accountId: 'acct_1' })).toBe(
      fakeTestKey(),
    );
  });

  it('refuses a live key and never puts the key in the error', () => {
    const live = fakeLiveKey();
    let message = '';
    try {
      assertTestModeCredentials({ kind: 'direct-key', key: live });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/not a test-mode key/);
    expect(message).not.toContain(live);
    expect(() =>
      assertTestModeCredentials({ kind: 'connect', platformKey: fakeTestKey(), accountId: 'not-an-account' }),
    ).toThrow(/acct_/);
    expect(() => assertTestModeCredentials({ kind: 'direct-key', key: fakeTestKey('rk') })).not.toThrow();
  });
});

describe('Stripe Connect flag', () => {
  const redirect = config.redirectUri;
  it('is off unless STRIPE_CONNECT_ENABLED is "true" and both settings are filled in', () => {
    expect(stripeConnectFromEnv({}, redirect, config.stateSecret).enabled).toBe(false);
    expect(
      stripeConnectFromEnv({ STRIPE_CONNECT_ENABLED: 'true' }, redirect, config.stateSecret).enabled,
    ).toBe(false);
    expect(
      stripeConnectFromEnv(
        {
          STRIPE_CONNECT_ENABLED: 'true',
          STRIPE_CONNECT_CLIENT_ID: 'ca_1',
          STRIPE_PLATFORM_SECRET_KEY: fakeLiveKey(),
        },
        redirect,
        config.stateSecret,
      ),
    ).toEqual({ enabled: false, reason: 'the platform key is not a test-mode key' });
    const on = stripeConnectFromEnv(
      {
        STRIPE_CONNECT_ENABLED: 'true',
        STRIPE_CONNECT_CLIENT_ID: 'ca_1',
        STRIPE_PLATFORM_SECRET_KEY: fakeTestKey(),
      },
      redirect,
      config.stateSecret,
    );
    expect(on.enabled).toBe(true);
  });
});

describe('Stripe Connect OAuth', () => {
  it('builds an authorize URL with the read-only scope and a signed state', () => {
    const { url, state } = buildStripeAuthorizeUrl({
      config,
      companyId: 'co_1',
      userId: 'user_1',
      clock: fakeClock(0),
    });
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://connect.stripe.com/oauth/authorize');
    expect(parsed.searchParams.get('scope')).toBe('read_only');
    expect(parsed.searchParams.get('response_type')).toBe('code');
    expect(parsed.searchParams.get('client_id')).toBe('ca_testclient');
    expect(parsed.searchParams.get('redirect_uri')).toBe(config.redirectUri);
    expect(parsed.searchParams.get('state')).toBe(state);
    expect(url).not.toContain(config.platformKey);
  });

  it('exchanges the code at the token endpoint and returns connect credentials', async () => {
    const clock = fakeClock(0);
    const { state } = buildStripeAuthorizeUrl({
      config,
      companyId: 'co_1',
      userId: 'user_1',
      clock,
      nonce: 'n1',
    });
    const { fetch, calls } = stubFetch(() =>
      jsonResponse(200, {
        access_token: 'ignored-access-token',
        refresh_token: 'ignored-refresh-token',
        token_type: 'bearer',
        stripe_user_id: 'acct_1Connected',
        scope: 'read_only',
        livemode: false,
      }),
    );
    const result = await handleStripeCallback({
      config,
      query: { code: 'ac_code', state },
      expectedNonce: 'n1',
      fetch,
      clock,
    });
    expect(result).toMatchObject({
      ok: true,
      accountId: 'acct_1Connected',
      livemode: false,
      state: { companyId: 'co_1', userId: 'user_1' },
      credentials: { kind: 'connect', accountId: 'acct_1Connected' },
    });
    // Stripe's own tokens are dropped: we read through the platform key.
    expect(JSON.stringify(result)).not.toContain('ignored-');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(STRIPE_CONNECT_TOKEN_URL);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.body).toBe('grant_type=authorization_code&code=ac_code');
  });

  it('refuses a forged, expired or foreign-browser state before calling Stripe', async () => {
    const clock = fakeClock(0);
    const { state } = buildStripeAuthorizeUrl({
      config,
      companyId: 'co_1',
      userId: 'user_1',
      clock,
      nonce: 'n1',
    });
    const { fetch, calls } = stubFetch(() => jsonResponse(200, {}));
    const forged = await handleStripeCallback({
      config,
      query: { code: 'c', state: `${state}x` },
      fetch,
      clock,
    });
    expect(forged).toMatchObject({ ok: false, code: 'invalid-state' });
    const otherBrowser = await handleStripeCallback({
      config,
      query: { code: 'c', state },
      expectedNonce: 'someone-else',
      fetch,
      clock,
    });
    expect(otherBrowser).toMatchObject({ ok: false, code: 'invalid-state' });
    clock.advance(11 * 60_000);
    const expired = await handleStripeCallback({ config, query: { code: 'c', state }, fetch, clock });
    expect(expired).toMatchObject({ ok: false, code: 'invalid-state', reason: 'state has expired' });
    expect(calls).toHaveLength(0);
  });

  it('reports a cancel, a refused code and a wrong scope without leaking the code', async () => {
    const clock = fakeClock(0);
    const { state } = buildStripeAuthorizeUrl({ config, companyId: 'co_1', userId: 'user_1', clock });
    const none = stubFetch(() => jsonResponse(200, {}));
    expect(
      await handleStripeCallback({
        config,
        query: { state, error: 'access_denied' },
        fetch: none.fetch,
        clock,
      }),
    ).toMatchObject({ ok: false, code: 'cancelled' });
    expect(none.calls).toHaveLength(0);

    const refused = stubFetch(() =>
      jsonResponse(400, {
        error: 'invalid_grant',
        error_description: 'Authorization code does not exist: ac_secretcode',
      }),
    );
    const bad = await handleStripeCallback({
      config,
      query: { code: 'ac_secretcode', state },
      fetch: refused.fetch,
      clock,
    });
    expect(bad).toEqual({ ok: false, code: 'failed', reason: 'Stripe refused the code (invalid_grant)' });

    const writeScope = stubFetch(() => jsonResponse(200, { stripe_user_id: 'acct_1', scope: 'read_write' }));
    expect(
      await handleStripeCallback({ config, query: { code: 'c', state }, fetch: writeScope.fetch, clock }),
    ).toMatchObject({ ok: false, code: 'wrong-scope' });
  });
});
