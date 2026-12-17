import {
  hashRealmId,
  InMemorySecretStore,
  signIntuitPayload,
  type QuickBooksOAuthConfig,
} from '@stratiq/connectors/quickbooks';
import { fakeClock, jsonResponse, stubFetch } from '@stratiq/connectors/testing';
import { describe, expect, it } from 'vitest';
import { finishQuickBooksConnect, startQuickBooksConnect } from './connect';
import { handleQuickBooksWebhook } from './webhook';

const config: QuickBooksOAuthConfig = {
  clientId: 'client-id',
  clientSecret: ['client', 'secret', 'for', 'tests'].join('-'),
  redirectUri: 'http://localhost:3000/api/connect/quickbooks/callback',
  stateSecret: 'state-secret-for-tests',
  environment: 'sandbox',
};
const REALM = '9341453908059321';
const clock = fakeClock(Date.UTC(2026, 10, 28, 10));
const tokens = () =>
  stubFetch(() =>
    jsonResponse(200, {
      token_type: 'bearer',
      access_token: 'access-1',
      refresh_token: 'refresh-1',
      expires_in: 3600,
      x_refresh_token_expires_in: 8_726_400,
    }),
  );
const stateOf = (url: string) => new URL(url).searchParams.get('state');

describe('Connect to QuickBooks (S7.1.1)', () => {
  it("start: Intuit's sign-in page, read-only accounting scope, our callback, a signed state", () => {
    const url = new URL(
      startQuickBooksConnect({ config, companyId: 'co-1', userId: 'u-1', nonce: 'n-1', clock }),
    );
    expect(url.origin + url.pathname).toBe('https://appcenter.intuit.com/connect/oauth2');
    expect(url.searchParams.get('scope')).toBe('com.intuit.quickbooks.accounting');
    expect(url.searchParams.get('redirect_uri')).toBe(config.redirectUri);
    expect(url.searchParams.get('state')).toBeTruthy();
  });

  it('finish: tokens and realm go to the secret store; the row keeps only a fingerprint', async () => {
    const state = stateOf(
      startQuickBooksConnect({ config, companyId: 'co-1', userId: 'u-1', nonce: 'n-1', clock }),
    );
    const secrets = new InMemorySecretStore();
    const result = await finishQuickBooksConnect({
      config,
      query: { code: 'code-1', state, realmId: REALM },
      nonce: 'n-1',
      companyId: 'co-1',
      userId: 'u-1',
      secrets,
      fetch: tokens().fetch,
      clock,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.realmHash).toBe(hashRealmId(REALM));
    expect(result.record).toMatchObject({ companyId: 'co-1', status: 'connected', environment: 'sandbox' });
    expect(JSON.stringify(result.record)).not.toContain(REALM);
    expect(JSON.stringify(result.record)).not.toContain('access-1');
    expect(secrets.size).toBe(1);
  });

  it('refuses a state from another browser, another company, or a cancelled sign-in', async () => {
    const state = stateOf(
      startQuickBooksConnect({ config, companyId: 'co-1', userId: 'u-1', nonce: 'n-1', clock }),
    );
    const base = {
      config,
      query: { code: 'c', state, realmId: REALM },
      companyId: 'co-1',
      userId: 'u-1',
      clock,
    };
    const run = (over: Partial<Parameters<typeof finishQuickBooksConnect>[0]>) =>
      finishQuickBooksConnect({
        ...base,
        nonce: 'n-1',
        secrets: new InMemorySecretStore(),
        fetch: tokens().fetch,
        ...over,
      });
    expect((await run({ nonce: 'other-browser' })).ok).toBe(false);
    expect(await run({ companyId: 'co-2' })).toMatchObject({ ok: false, code: 'wrong-company' });
    expect(await run({ query: { error: 'access_denied', state } })).toMatchObject({
      ok: false,
      code: 'cancelled',
    });
  });

  describe('two Intuit key pairs (ADR-0108)', () => {
    const production: QuickBooksOAuthConfig = {
      ...config,
      clientId: 'prod-client-id',
      clientSecret: ['prod', 'secret', 'for', 'tests'].join('-'),
      redirectUri: 'https://app.example.test/api/connect/quickbooks/callback',
      environment: 'production',
    };
    const configFor = (on: { sandbox: boolean; production: boolean }) => (e: 'sandbox' | 'production') =>
      e === 'production' ? (on.production ? production : null) : on.sandbox ? config : null;

    it('a production connect swaps the code with the production keys and saves "production"', async () => {
      const state = stateOf(
        startQuickBooksConnect({ config: production, companyId: 'co-1', userId: 'u-1', nonce: 'n-1', clock }),
      );
      const stub = tokens();
      const result = await finishQuickBooksConnect({
        config,
        configFor: configFor({ sandbox: true, production: true }),
        query: { code: 'code-1', state, realmId: REALM },
        nonce: 'n-1',
        companyId: 'co-1',
        userId: 'u-1',
        secrets: new InMemorySecretStore(),
        fetch: stub.fetch,
        clock,
      });
      expect(result).toMatchObject({ ok: true, record: { environment: 'production' } });
      const auth = stub.calls[0]?.headers.Authorization ?? '';
      expect(Buffer.from(auth.replace('Basic ', ''), 'base64').toString()).toMatch(/^prod-client-id:/);
    });

    it('a sandbox connect keeps the development keys when production is on as well', async () => {
      const state = stateOf(
        startQuickBooksConnect({ config, companyId: 'co-1', userId: 'u-1', nonce: 'n-1', clock }),
      );
      const result = await finishQuickBooksConnect({
        config: production,
        configFor: configFor({ sandbox: true, production: true }),
        query: { code: 'code-1', state, realmId: REALM },
        nonce: 'n-1',
        companyId: 'co-1',
        userId: 'u-1',
        secrets: new InMemorySecretStore(),
        fetch: tokens().fetch,
        clock,
      });
      expect(result).toMatchObject({ ok: true, record: { environment: 'sandbox' } });
    });

    it('a production state is refused once production is switched off, before any call to Intuit', async () => {
      const state = stateOf(
        startQuickBooksConnect({ config: production, companyId: 'co-1', userId: 'u-1', nonce: 'n-1', clock }),
      );
      const stub = tokens();
      const result = await finishQuickBooksConnect({
        config,
        configFor: configFor({ sandbox: true, production: false }),
        query: { code: 'code-1', state, realmId: REALM },
        nonce: 'n-1',
        companyId: 'co-1',
        userId: 'u-1',
        secrets: new InMemorySecretStore(),
        fetch: stub.fetch,
        clock,
      });
      expect(result).toMatchObject({ ok: false, code: 'failed' });
      expect(stub.calls).toHaveLength(0);
    });
  });
});

describe('Intuit change notifications (S7.3.2)', () => {
  const token = ['verifier', 'token', 'for', 'tests'].join('-');
  const body = JSON.stringify({
    eventNotifications: [
      {
        realmId: REALM,
        dataChangeEvent: { entities: [{ name: 'Purchase', id: '330', operation: 'Delete' }] },
      },
    ],
  });
  const prodToken = ['production', 'verifier', 'for', 'tests'].join('-');
  const deps = (calls: string[]) => ({
    verifierTokens: [token, undefined],
    companiesForRealm: async (hash: string) => (hash === hashRealmId(REALM) ? ['co-1'] : []),
    changed: async (companyId: string) => {
      calls.push(companyId);
    },
  });

  it('a signed notification asks for a sync of the company', async () => {
    const calls: string[] = [];
    const res = await handleQuickBooksWebhook(body, signIntuitPayload(token, body), deps(calls));
    expect(res).toEqual({ status: 200, body: { received: true, companies: 1 } });
    expect(calls).toEqual(['co-1']);
    expect(JSON.stringify(res.body)).not.toContain(REALM);
  });

  it('a bad signature is refused, and a missing token answers 503', async () => {
    const calls: string[] = [];
    expect((await handleQuickBooksWebhook(body, 'bad', deps(calls))).status).toBe(401);
    expect(
      (await handleQuickBooksWebhook(body, 'x', { ...deps(calls), verifierTokens: [undefined, ''] })).status,
    ).toBe(503);
    expect(calls).toEqual([]);
  });

  it('a notification signed with the production token is taken too (ADR-0108)', async () => {
    const calls: string[] = [];
    const both = { ...deps(calls), verifierTokens: [token, prodToken] };
    expect((await handleQuickBooksWebhook(body, signIntuitPayload(prodToken, body), both)).status).toBe(200);
    expect((await handleQuickBooksWebhook(body, signIntuitPayload(token, body), both)).status).toBe(200);
    expect((await handleQuickBooksWebhook(body, signIntuitPayload('other-token-x', body), both)).status).toBe(
      401,
    );
    expect(calls).toEqual(['co-1', 'co-1']);
  });
});
