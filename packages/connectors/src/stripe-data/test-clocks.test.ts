import { describe, expect, it } from 'vitest';
import { createStripeDataClient } from './client';
import { runStripeTestClockPass } from './test-clocks';
import { InMemoryRawStore } from '../shared/memory-stores';
import { createFakeStripe } from '../testing/fake-stripe';
import { fakeClock, fakeTestKey } from '../testing/stub-fetch';

const NOW = Date.UTC(2026, 11, 5, 12); // 5 Dec 2026
const companyId = 'co_1';

function sandbox() {
  // One plain customer (no clock) and two on a clock started 16 Feb 2026. `_clock` is the fake's marker
  // for "Stripe leaves this out of plain lists".
  const onClock = { _clock: 'clock_1' };
  return createFakeStripe({
    lists: {
      'test_helpers/test_clocks': [{ id: 'clock_1', object: 'test_helpers.test_clock', status: 'ready' }],
      customers: [
        { id: 'cus_plain', object: 'customer', created: 1_763_300_000 },
        { id: 'cus_a', object: 'customer', created: 1_771_243_200, test_clock: 'clock_1', ...onClock },
        { id: 'cus_b', object: 'customer', created: 1_771_243_200, test_clock: 'clock_1', ...onClock },
      ],
      subscriptions: [
        { id: 'sub_plain', object: 'subscription', status: 'active', customer: 'cus_plain' },
        { id: 'sub_a', object: 'subscription', status: 'active', customer: 'cus_a', ...onClock },
        { id: 'sub_b', object: 'subscription', status: 'canceled', customer: 'cus_b', ...onClock },
      ],
      invoices: [
        { id: 'in_plain', object: 'invoice', customer: 'cus_plain', lines: { has_more: false, data: [] } },
        {
          id: 'in_a1',
          object: 'invoice',
          customer: 'cus_a',
          lines: { has_more: false, data: [] },
          ...onClock,
        },
        {
          id: 'in_a2',
          object: 'invoice',
          customer: 'cus_a',
          lines: { has_more: false, data: [] },
          ...onClock,
        },
        {
          id: 'in_b1',
          object: 'invoice',
          customer: 'cus_b',
          lines: { has_more: false, data: [] },
          ...onClock,
        },
      ],
      charges: [
        { id: 'ch_plain', object: 'charge', customer: 'cus_plain', balance_transaction: 'txn_plain' },
        { id: 'ch_a1', object: 'charge', customer: 'cus_a', balance_transaction: 'txn_a1', ...onClock },
        { id: 'ch_b1', object: 'charge', customer: 'cus_b', balance_transaction: null, ...onClock },
      ],
      balance_transactions: [
        { id: 'txn_plain', object: 'balance_transaction' },
        { id: 'txn_a1', object: 'balance_transaction', ...onClock },
      ],
    },
  });
}

function setup() {
  const fake = sandbox();
  const clock = fakeClock(NOW);
  const rawStore = new InMemoryRawStore();
  const client = createStripeDataClient({
    credentials: { kind: 'direct-key', key: fakeTestKey() },
    fetch: fake.fetch,
    clock,
    sleep: async (ms: number) => clock.advance(ms),
    maxRetries: 0,
  });
  const run = () => runStripeTestClockPass({ companyId, client, rawStore, syncRunId: 'run_1', clock });
  return { fake, rawStore, run };
}

const idsOf = async (store: InMemoryRawStore, objectType: string) =>
  (await store.listLatest({ companyId, source: 'stripe', objectType })).map((r) => r.sourceId).sort();

describe('Stripe test-clock pass', () => {
  it('reads each clock’s customers, subscriptions, invoices, charges and balance transactions', async () => {
    const t = setup();
    const result = await t.run();
    expect(result.clocks).toBe(1);
    expect(result.counts).toEqual({
      customer: 2,
      subscription: 2,
      invoice: 3,
      charge: 2,
      balance_transaction: 1,
    });
    expect(await idsOf(t.rawStore, 'customer')).toEqual(['cus_a', 'cus_b']);
    expect(await idsOf(t.rawStore, 'subscription')).toEqual(['sub_a', 'sub_b']);
    expect(await idsOf(t.rawStore, 'invoice')).toEqual(['in_a1', 'in_a2', 'in_b1']);
    expect(await idsOf(t.rawStore, 'balance_transaction')).toEqual(['txn_a1']);
    expect(t.fake.nonGetCalls).toEqual([]);
  });

  it('stores nothing twice when run again', async () => {
    const t = setup();
    const first = await t.run();
    const second = await t.run();
    expect(first.inserted).toBe(10);
    expect(second.inserted).toBe(0);
  });

  it('reads nothing when the account has no test clocks', async () => {
    const t = setup();
    t.fake.data.lists['test_helpers/test_clocks'] = [];
    const result = await t.run();
    expect(result).toEqual({ clocks: 0, counts: {}, inserted: 0 });
  });
});
