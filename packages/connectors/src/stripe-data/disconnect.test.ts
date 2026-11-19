import { describe, expect, it } from 'vitest';
import { saveStripeConnection, saveStripeDirectKeyConnection } from './connection';
import { deauthorizeStripeAccount, disconnectStripe } from './disconnect';
import { STRIPE_CONNECT_DEAUTHORIZE_URL } from './connect-oauth';
import { InMemorySecretStore } from '../shared/secret-store';
import { fakeTestKey, jsonResponse, stubFetch } from '../testing/stub-fetch';

const config = { clientId: 'ca_testclient', platformKey: fakeTestKey() };
const now = '2026-11-19T10:00:00.000Z';

async function connected(secrets: InMemorySecretStore) {
  return saveStripeConnection({
    callback: {
      ok: true,
      state: { provider: 'stripe', companyId: 'co_1', userId: 'user_1', nonce: 'n', exp: 0 },
      accountId: 'acct_1Connected',
      livemode: false,
      scope: 'read_only',
      credentials: { kind: 'connect', platformKey: config.platformKey, accountId: 'acct_1Connected' },
    },
    secrets,
    nowIso: '2026-11-01T00:00:00.000Z',
  });
}

describe('Stripe disconnect', () => {
  it('revokes at Stripe, deletes the secret and marks the connection disconnected', async () => {
    const secrets = new InMemorySecretStore();
    const connection = await connected(secrets);
    const { fetch, calls } = stubFetch(() => jsonResponse(200, { stripe_user_id: 'acct_1Connected' }));

    const out = await disconnectStripe({ connection, secrets, config, fetch, userId: 'user_9', nowIso: now });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(STRIPE_CONNECT_DEAUTHORIZE_URL);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.body).toBe('client_id=ca_testclient&stripe_user_id=acct_1Connected');
    expect(out.revokedAtStripe).toBe(true);
    expect(out.connection).toMatchObject({ status: 'disconnected', disconnectedAt: now, companyId: 'co_1' });
    expect(out.audit).toEqual({
      action: 'stripe-data.disconnected',
      companyId: 'co_1',
      by: 'user_9',
      at: now,
      note: 'revoked at Stripe',
    });
    expect(JSON.stringify(out)).not.toContain('acct_1Connected');
    expect(secrets.size).toBe(0);
  });

  it('treats an already revoked account as done', async () => {
    const { fetch } = stubFetch(() =>
      jsonResponse(401, {
        error: 'invalid_client',
        error_description: 'This application is not connected to stripe account acct_1Connected',
      }),
    );
    expect(await deauthorizeStripeAccount({ config, accountId: 'acct_1Connected', fetch })).toEqual({
      ok: true,
      alreadyRevoked: true,
    });
  });

  it('still disconnects on our side when Stripe refuses or cannot be reached', async () => {
    for (const handler of [
      () => jsonResponse(500, { error: 'server_error' }),
      () => {
        throw new Error('network down');
      },
    ]) {
      const secrets = new InMemorySecretStore();
      const connection = await connected(secrets);
      const out = await disconnectStripe({
        connection,
        secrets,
        config,
        fetch: stubFetch(handler).fetch,
        userId: 'user_9',
        nowIso: now,
      });
      expect(out.revokedAtStripe).toBe(false);
      expect(out.connection.status).toBe('disconnected');
      expect(secrets.size).toBe(0);
      expect(out.audit.note).not.toContain('acct_');
    }
  });

  it('deletes a pasted key without calling Stripe', async () => {
    const secrets = new InMemorySecretStore();
    const connection = await saveStripeDirectKeyConnection({
      companyId: 'co_2',
      userId: 'user_2',
      key: fakeTestKey('rk'),
      secrets,
      nowIso: now,
    });
    const { fetch, calls } = stubFetch(() => jsonResponse(200, {}));
    const out = await disconnectStripe({ connection, secrets, fetch, userId: 'user_2', nowIso: now });
    expect(calls).toHaveLength(0);
    expect(out.connection.status).toBe('disconnected');
    expect(secrets.size).toBe(0);
  });
});
