import { describe, expect, it } from 'vitest';
import {
  hashStripeAccountId,
  loadStripeCredentials,
  saveStripeConnection,
  saveStripeDirectKeyConnection,
} from './connection';
import { InMemorySecretStore, connectionSecretRef } from '../shared/secret-store';
import { fakeTestKey } from '../testing/stub-fetch';

const callback = {
  ok: true as const,
  state: { provider: 'stripe' as const, companyId: 'co_1', userId: 'user_1', nonce: 'n', exp: 0 },
  accountId: 'acct_1Connected',
  livemode: false,
  scope: 'read_only',
  credentials: { kind: 'connect' as const, platformKey: fakeTestKey(), accountId: 'acct_1Connected' },
};

describe('Stripe connection secrets', () => {
  it('puts the account ID in the secret store only; the connection row holds a reference and a hash', async () => {
    const secrets = new InMemorySecretStore();
    const row = await saveStripeConnection({ callback, secrets, nowIso: '2026-11-19T00:00:00.000Z' });

    expect(JSON.stringify(row)).not.toContain('acct_1Connected');
    expect(JSON.stringify(row)).not.toContain(fakeTestKey());
    expect(row).toMatchObject({
      companyId: 'co_1',
      status: 'connected',
      method: 'connect',
      scopes: ['read_only'],
      tokenRef: connectionSecretRef('co_1', 'stripe'),
      externalAccountHash: hashStripeAccountId('acct_1Connected'),
      connectedBy: 'user_1',
    });
    expect(await secrets.get(row.tokenRef)).toBe('{"kind":"connect","accountId":"acct_1Connected"}');

    const credentials = await loadStripeCredentials({
      companyId: 'co_1',
      secrets,
      platformKey: fakeTestKey(),
    });
    expect(credentials).toEqual({
      kind: 'connect',
      platformKey: fakeTestKey(),
      accountId: 'acct_1Connected',
    });
    await expect(loadStripeCredentials({ companyId: 'co_1', secrets })).rejects.toThrow(/platform key/);
  });

  it('stores a pasted key the same way and returns null when nothing is connected', async () => {
    const secrets = new InMemorySecretStore();
    const row = await saveStripeDirectKeyConnection({
      companyId: 'co_2',
      userId: 'user_2',
      key: fakeTestKey('rk'),
      secrets,
      nowIso: '2026-11-19T00:00:00.000Z',
    });
    expect(JSON.stringify(row)).not.toContain(fakeTestKey('rk'));
    expect(await loadStripeCredentials({ companyId: 'co_2', secrets })).toEqual({
      kind: 'direct-key',
      key: fakeTestKey('rk'),
    });
    expect(await loadStripeCredentials({ companyId: 'nobody', secrets })).toBeNull();
  });
});
