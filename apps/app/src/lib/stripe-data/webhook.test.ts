import {
  hashStripeAccountId,
  signStripeDataPayload,
  type StripeEventOutcome,
} from '@stratiq/connectors/stripe-data';
import { describe, expect, it } from 'vitest';
import { handleStripeDataWebhook, type StripeWebhookDeps } from './webhook';
import { requestStripeRefresh } from './refresh';

// Built at run time, so nothing secret-shaped sits in the repo (lesson E12).
const SECRET = ['whsec', 'unit', 'test', 'value'].join('_');
const NOW = 1_793_491_200;

function deps(over: Partial<StripeWebhookDeps> = {}) {
  const calls: string[] = [];
  const outcome: StripeEventOutcome = {
    status: 'applied',
    eventId: 'evt_1',
    objectType: 'customer',
    sourceId: 'cus_1',
    deleted: false,
    changed: true,
  };
  const d: StripeWebhookDeps = {
    secret: SECRET,
    nowSeconds: NOW,
    companiesForAccount: async (hash) => (hash === hashStripeAccountId('acct_1') ? ['co-1'] : []),
    handleEvent: async (companyId) => {
      calls.push(`handle:${companyId}`);
      return outcome;
    },
    changed: async (companyId) => {
      calls.push(`changed:${companyId}`);
    },
    disconnected: async (companyId) => {
      calls.push(`disconnected:${companyId}`);
    },
    ...over,
  };
  return { d, calls };
}

const signed = (body: string) => signStripeDataPayload(SECRET, body, NOW);

describe('the data webhook (S6.3.1)', () => {
  const event = JSON.stringify({
    id: 'evt_1',
    type: 'customer.updated',
    account: 'acct_1',
    data: { object: {} },
  });

  it('refuses a bad signature before reading anything', async () => {
    const { d, calls } = deps();
    const res = await handleStripeDataWebhook(event, 't=1,v1=00', d);
    expect(res.status).toBe(400);
    expect(calls).toEqual([]);
  });

  it('answers 503 when the secret is not set, instead of accepting unsigned events', async () => {
    const { d } = deps({ secret: undefined });
    expect((await handleStripeDataWebhook(event, signed(event), d)).status).toBe(503);
  });

  it('stores the event for the connected company, then asks for the cleaned rows', async () => {
    const { d, calls } = deps();
    const res = await handleStripeDataWebhook(event, signed(event), d);
    expect(res).toEqual({
      status: 200,
      body: { received: true, id: 'evt_1', handled: 1, outcomes: ['applied'] },
    });
    expect(calls).toEqual(['handle:co-1', 'changed:co-1']);
    // The answer names no account.
    expect(JSON.stringify(res.body)).not.toContain('acct_1');
  });

  it('a duplicate changes nothing; a deauthorization disconnects', async () => {
    const dup = deps({ handleEvent: async () => ({ status: 'duplicate', eventId: 'evt_1' }) });
    await handleStripeDataWebhook(event, signed(event), dup.d);
    expect(dup.calls).toEqual([]);
    const gone = deps({ handleEvent: async () => ({ status: 'deauthorized', eventId: 'evt_2' }) });
    await handleStripeDataWebhook(event, signed(event), gone.d);
    expect(gone.calls).toEqual(['disconnected:co-1']);
  });

  it('an event with no connected account (the practice sandbox has none) is acknowledged and left', async () => {
    const plain = JSON.stringify({ id: 'evt_3', type: 'customer.updated', data: { object: {} } });
    const { d, calls } = deps();
    const res = await handleStripeDataWebhook(plain, signed(plain), d);
    expect(res.body).toMatchObject({ received: true, handled: 0 });
    expect(calls).toEqual([]);
  });
});

describe('"Refresh now" (S6.3.3)', () => {
  const now = Date.UTC(2026, 10, 27, 12);
  const base = (over: Partial<Parameters<typeof requestStripeRefresh>[0]> = {}) => {
    let started = 0;
    return {
      deps: {
        nowMs: now,
        connected: async () => true,
        recent: async () => ({ refreshesMs: [] as number[], running: false }),
        start: async () => {
          started += 1;
        },
        ...over,
      },
      started: () => started,
    };
  };

  it('starts a sync when allowed', async () => {
    const t = base();
    expect(await requestStripeRefresh(t.deps)).toEqual({
      status: 202,
      body: { started: true, remainingToday: 11 },
    });
    expect(t.started()).toBe(1);
  });

  it('says so in plain words when it is too soon, and starts nothing', async () => {
    const t = base({ recent: async () => ({ refreshesMs: [now - 60_000], running: false }) });
    const res = await requestStripeRefresh(t.deps);
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ started: false, retryAfterSeconds: 240 });
    expect(t.started()).toBe(0);
  });

  it('waits while a sync runs, and needs a connection', async () => {
    expect(
      (await requestStripeRefresh(base({ recent: async () => ({ refreshesMs: [], running: true }) }).deps))
        .status,
    ).toBe(429);
    expect((await requestStripeRefresh(base({ connected: async () => false }).deps)).status).toBe(409);
  });
});
