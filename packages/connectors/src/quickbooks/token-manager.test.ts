import { describe, expect, it } from 'vitest';
import type { QuickBooksOAuthConfig } from './oauth';
import { createQuickBooksTokenManager, QuickBooksConnectionBrokenError } from './token-manager';
import type { ActionItemDescriptor } from '../shared/items';
import { InMemoryLock } from '../shared/lock';
import { InMemorySecretStore, quickBooksTokenStore } from '../shared/secret-store';
import { fakeClock, jsonResponse, stubFetch, type StubHandler } from '../testing/stub-fetch';

const config: QuickBooksOAuthConfig = {
  clientId: 'intuit-client-id',
  clientSecret: 'intuit-client-pass',
  redirectUri: 'http://localhost:3000/api/connect/quickbooks/callback',
  stateSecret: 'state-secret-for-tests-only',
  environment: 'sandbox',
};
const NOW = Date.UTC(2026, 10, 19, 9);
const s = NOW / 1000;
const HOUR = 3600;
const DAY = 24 * HOUR;
const REALM = '9341453908059321';

async function setup(handler: StubHandler, secret: { accessIn?: number; refreshIn?: number } | null = {}) {
  const clock = fakeClock(NOW);
  const secrets = new InMemorySecretStore();
  const tokens = quickBooksTokenStore(secrets);
  if (secret)
    await tokens.save('co_1', {
      realmId: REALM,
      accessToken: 'access-1',
      accessTokenExpiresAt: s + (secret.accessIn ?? HOUR),
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: s + (secret.refreshIn ?? 100 * DAY),
    });
  const stub = stubFetch(handler);
  const brokenItems: ActionItemDescriptor[] = [];
  const refreshed: number[] = [];
  const manager = createQuickBooksTokenManager({
    companyId: 'co_1',
    config,
    tokens,
    fetch: stub.fetch,
    clock,
    onBroken: (item) => void brokenItems.push(item),
    onRefreshed: (e) => void refreshed.push(e.refreshTokenExpiresAt),
  });
  return { clock, tokens, manager, brokenItems, refreshed, ...stub };
}

let issued = 1;
const rotate: StubHandler = () => {
  issued++;
  return jsonResponse(200, {
    access_token: `access-${issued}`,
    refresh_token: `refresh-${issued}`,
    expires_in: HOUR,
    x_refresh_token_expires_in: 100 * DAY,
  });
};

describe('QuickBooks token manager', () => {
  it('hands out the stored access token while it is valid, without calling Intuit', async () => {
    const t = await setup(rotate);
    expect(await t.manager.getAccess()).toEqual({ accessToken: 'access-1', realmId: REALM });
    expect(t.calls).toHaveLength(0);
  });

  it('refreshes automatically when the access token is about to expire, and ALWAYS stores the newest refresh token', async () => {
    issued = 1;
    const t = await setup(rotate);

    t.clock.advance((HOUR - 200) * 1000); // inside the 5-minute safety margin
    expect(await t.manager.getAccess()).toEqual({ accessToken: 'access-2', realmId: REALM });
    expect(t.calls[0]?.body).toBe('grant_type=refresh_token&refresh_token=refresh-1');
    expect(await t.tokens.load('co_1')).toMatchObject({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
      realmId: REALM,
    });

    // An hour later the next refresh must use refresh-2, never the old refresh-1.
    t.clock.advance(HOUR * 1000);
    expect((await t.manager.getAccess()).accessToken).toBe('access-3');
    expect(t.calls[1]?.body).toBe('grant_type=refresh_token&refresh_token=refresh-2');
    expect((await t.tokens.load('co_1'))?.refreshToken).toBe('refresh-3');
    expect(t.refreshed).toHaveLength(2);

    // Still valid: no third call.
    await t.manager.getAccess();
    expect(t.calls).toHaveLength(2);
  });

  it('shares one refresh between callers that ask at the same time', async () => {
    issued = 1;
    const t = await setup(rotate, { accessIn: 0 });
    const [a, b, c] = await Promise.all([
      t.manager.getAccess(),
      t.manager.getAccess(),
      t.manager.forceRefresh(),
    ]);
    expect(t.calls).toHaveLength(1);
    expect(new Set([a.accessToken, b.accessToken, c.accessToken])).toEqual(new Set(['access-2']));
  });

  it('warns before the refresh token can expire', async () => {
    const t = await setup(rotate, { refreshIn: 100 * DAY });
    expect(await t.manager.health()).toEqual({
      status: 'ok',
      refreshTokenExpiresAt: s + 100 * DAY,
      daysLeft: 100,
    });

    t.clock.advance(87 * DAY * 1000); // 13 days left
    const health = await t.manager.health();
    expect(health).toMatchObject({ status: 'expiring-soon', daysLeft: 13 });
    expect(health.status === 'expiring-soon' ? health.item : null).toMatchObject({
      severity: 'Medium',
      code: 'connection-expiring',
      companyId: 'co_1',
      source: 'quickbooks',
    });
    expect(t.calls).toHaveLength(0);
  });

  it('simulated expiry: marks the connection broken with a High item and asks the founder to reconnect', async () => {
    const t = await setup(rotate, { refreshIn: 100 * DAY });
    t.clock.advance(101 * DAY * 1000); // nobody synced for 101 days

    expect(await t.manager.health()).toMatchObject({ status: 'broken', item: { severity: 'High' } });
    const error = await t.manager.getAccess().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(QuickBooksConnectionBrokenError);
    expect((error as QuickBooksConnectionBrokenError).item).toMatchObject({
      severity: 'High',
      code: 'connection-broken',
      title: 'QuickBooks needs to be reconnected',
      dedupeKey: 'co_1:quickbooks:connection-broken',
    });
    expect((error as Error).message).toMatch(/Reconnect QuickBooks/);
    expect(t.brokenItems).toHaveLength(1);
    // The dead token is never even sent.
    expect(t.calls).toHaveLength(0);
  });

  it('marks the connection broken when Intuit rejects the refresh token (revoked by the founder)', async () => {
    const t = await setup(() => jsonResponse(400, { error: 'invalid_grant' }), { accessIn: 0 });
    await expect(t.manager.getAccess()).rejects.toBeInstanceOf(QuickBooksConnectionBrokenError);
    expect(t.brokenItems[0]).toMatchObject({ severity: 'High', code: 'connection-broken' });
    expect(JSON.stringify(t.brokenItems)).not.toContain('refresh-1');
    // The stored tokens are left alone: only a reconnect replaces them.
    expect((await t.tokens.load('co_1'))?.refreshToken).toBe('refresh-1');
  });

  it('a passing Intuit outage is not "broken": the error is retryable and the tokens are untouched', async () => {
    let down = true;
    issued = 1;
    const t = await setup((call) => (down ? jsonResponse(503, 'unavailable') : rotate(call)), {
      accessIn: 0,
    });
    await expect(t.manager.getAccess()).rejects.toMatchObject({ name: 'IntuitOAuthError', transient: true });
    expect(t.brokenItems).toHaveLength(0);
    expect((await t.tokens.load('co_1'))?.refreshToken).toBe('refresh-1');
    down = false;
    expect((await t.manager.getAccess()).accessToken).toBe('access-2');
  });

  it('a wrong app secret, as while it is being replaced, never asks the founder to reconnect (SEC5.D)', async () => {
    let wrong = true;
    issued = 1;
    const t = await setup((call) => (wrong ? jsonResponse(401, { error: 'invalid_client' }) : rotate(call)), {
      accessIn: 0,
    });
    await expect(t.manager.getAccess()).rejects.not.toBeInstanceOf(QuickBooksConnectionBrokenError);
    expect(t.brokenItems).toHaveLength(0);
    expect((await t.tokens.load('co_1'))?.refreshToken).toBe('refresh-1');
    wrong = false;
    expect((await t.manager.getAccess()).accessToken).toBe('access-2');
  });

  it('reports a company that never connected', async () => {
    const t = await setup(rotate, null);
    expect(await t.manager.health()).toEqual({ status: 'not-connected' });
    await expect(t.manager.getAccess()).rejects.toBeInstanceOf(QuickBooksConnectionBrokenError);
  });

  it('two workers on the same company refresh once: the second uses the token the first saved (ST5)', async () => {
    issued = 1;
    const clock = fakeClock(NOW);
    const tokens = quickBooksTokenStore(new InMemorySecretStore());
    await tokens.save('co_1', {
      realmId: REALM,
      accessToken: 'access-1',
      accessTokenExpiresAt: s + 60, // inside the safety margin: both workers want to refresh
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: s + 100 * DAY,
    });
    const stub = stubFetch(rotate);
    const lock = new InMemoryLock();
    const worker = () =>
      createQuickBooksTokenManager({ companyId: 'co_1', config, tokens, fetch: stub.fetch, clock, lock });
    const [a, b] = await Promise.all([worker().getAccess(), worker().getAccess()]);
    expect(stub.calls).toHaveLength(1);
    expect(a).toEqual({ accessToken: 'access-2', realmId: REALM });
    expect(b).toEqual({ accessToken: 'access-2', realmId: REALM });
    expect(await tokens.load('co_1')).toMatchObject({ refreshToken: 'refresh-2' });
  });

  it('after a 401, a worker whose token another worker already replaced takes the new one without calling Intuit (ST5)', async () => {
    issued = 1;
    const clock = fakeClock(NOW);
    const tokens = quickBooksTokenStore(new InMemorySecretStore());
    await tokens.save('co_1', {
      realmId: REALM,
      accessToken: 'access-1',
      accessTokenExpiresAt: s + HOUR,
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: s + 100 * DAY,
    });
    const stub = stubFetch(rotate);
    const lock = new InMemoryLock();
    const make = () =>
      createQuickBooksTokenManager({ companyId: 'co_1', config, tokens, fetch: stub.fetch, clock, lock });
    const first = make();
    const second = make();
    expect((await second.getAccess()).accessToken).toBe('access-1');
    await first.forceRefresh(); // worker one refreshes: access-2
    expect(stub.calls).toHaveLength(1);
    expect(await second.forceRefresh()).toEqual({ accessToken: 'access-2', realmId: REALM });
    expect(stub.calls).toHaveLength(1);
  });
});
