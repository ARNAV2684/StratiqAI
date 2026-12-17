import {
  createOAuthState,
  hashStripeAccountId,
  InMemoryCursorStore,
  InMemorySecretStore,
  stripeTokenStore,
  type FetchLike,
  type StripeAppConfig,
} from '@stratiq/connectors/stripe-data';
import { describe, expect, it } from 'vitest';
import { finishStripeConnect, startStripeConnect } from './connect';

const clock = { now: () => Date.UTC(2026, 11, 15, 9) };
const config: StripeAppConfig = {
  mode: 'sandbox',
  authorizeUrl: 'https://marketplace.stripe.com/oauth/v2/chnlink_test/authorize',
  clientId: 'ca_sandboxclient',
  tokenKey: `rk_test_${'x'.repeat(24)}`,
  redirectUri: 'http://localhost:3000/api/connect/stripe/callback',
  stateSecret: 'state-secret-for-tests-only',
  allowLive: false,
};
const tokens: FetchLike = async () => ({
  status: 200,
  ok: true,
  headers: { get: () => null },
  text: async () =>
    JSON.stringify({
      access_token: 'a1',
      refresh_token: 'r1',
      stripe_user_id: 'acct_1New',
      livemode: false,
    }),
});
const state = (companyId = 'co-1', userId = 'user-1') =>
  createOAuthState({ secret: config.stateSecret, provider: 'stripe', companyId, userId, clock, nonce: 'n1' });

async function finish(over: { previousAccountHash?: string | null; state?: string } = {}) {
  const secrets = new InMemorySecretStore();
  const cursors = new InMemoryCursorStore();
  const key = { companyId: 'co-1', source: 'stripe' as const, job: 'first-load', step: 'invoice' };
  await cursors.set(key, { cursor: 'in_9', done: true, count: 9, updatedAt: '2026-12-01T00:00:00Z' });
  const result = await finishStripeConnect({
    config,
    query: { code: 'ac_1', state: over.state ?? state() },
    nonce: 'n1',
    companyId: 'co-1',
    userId: 'user-1',
    previousAccountHash: over.previousAccountHash === undefined ? null : over.previousAccountHash,
    secrets,
    cursors,
    fetch: tokens,
    clock,
  });
  return { result, secrets, cursor: await cursors.get(key) };
}

describe('Connect Stripe through the StratiqAI app (ADR-0103)', () => {
  it('starts at the app install link', () => {
    const url = startStripeConnect({ config, companyId: 'co-1', userId: 'user-1', nonce: 'n1', clock });
    expect(url.startsWith(`${config.authorizeUrl}?`)).toBe(true);
  });

  it('a new account stores the tokens and starts the 24 months from the beginning', async () => {
    const { result, secrets, cursor } = await finish();
    expect(result).toMatchObject({ ok: true, accountChanged: true, record: { method: 'app-oauth' } });
    expect(await stripeTokenStore(secrets).load('co-1')).toMatchObject({
      kind: 'app-oauth',
      accountId: 'acct_1New',
    });
    expect(cursor).toBeNull();
  });

  it('reconnecting the same account carries on from where it was', async () => {
    const { result, cursor } = await finish({ previousAccountHash: hashStripeAccountId('acct_1New') });
    expect(result).toMatchObject({ ok: true, accountChanged: false });
    expect(cursor).not.toBeNull();
  });

  it('refuses a connect started for another company or person, and stores nothing', async () => {
    const { result, secrets } = await finish({ state: state('co-2') });
    expect(result).toMatchObject({ ok: false, code: 'wrong-company' });
    expect(secrets.size).toBe(0);
  });
});
