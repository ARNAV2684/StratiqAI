import { describe, expect, it } from 'vitest';
import { createStripeDataClient } from './client';
import { isStripeFirstLoadComplete, runStripeFirstLoad, FIRST_LOAD_JOB } from './first-load';
import { firstLoadWindowStart, STRIPE_OBJECTS } from './objects';
import { InMemoryCursorStore, InMemoryRawStore } from '../shared/memory-stores';
import type { ProgressEvent } from '../shared/stores';
import type { JsonObject } from '../shared/types';
import { createFakeStripe, fakeObjects, type FakeStripe } from '../testing/fake-stripe';
import { fakeClock, fakeTestKey } from '../testing/stub-fetch';

const NOW = Date.UTC(2026, 10, 19, 12); // 19 Nov 2026
const companyId = 'co_1';

function account(): FakeStripe {
  const line = (n: number): JsonObject => ({ id: `il_${n}`, object: 'line_item', amount: 100 * n });
  const bigInvoice: JsonObject = {
    id: 'in_big',
    object: 'invoice',
    created: 1_760_000_500,
    lines: { object: 'list', has_more: true, data: [line(1), line(2)], url: '/v1/invoices/in_big/lines' },
  };
  const invoices = [
    bigInvoice,
    ...fakeObjects('in', 'invoice', 4).map((i) => ({
      ...i,
      lines: { object: 'list', has_more: false, data: [line(9)] },
    })),
    // Older than 24 months: outside the window.
    {
      id: 'in_old',
      object: 'invoice',
      created: Math.floor(Date.UTC(2024, 9, 31) / 1000),
      lines: { data: [] },
    },
  ];
  return createFakeStripe({
    lists: {
      customers: fakeObjects('cus', 'customer', 7),
      products: fakeObjects('prod', 'product', 2),
      prices: fakeObjects('price', 'price', 3),
      coupons: [],
      subscriptions: [
        ...fakeObjects('sub', 'subscription', 3).map((s) => ({ ...s, status: 'active' })),
        { id: 'sub_cancelled', object: 'subscription', created: 1_700_000_000, status: 'canceled' },
      ],
      invoices,
      charges: fakeObjects('ch', 'charge', 5),
      refunds: fakeObjects('re', 'refund', 1),
      payouts: fakeObjects('po', 'payout', 2),
      balance_transactions: fakeObjects('txn', 'balance_transaction', 6),
      disputes: [],
      credit_notes: fakeObjects('cn', 'credit_note', 1),
    },
    invoiceLines: { in_big: [line(1), line(2), line(3), line(4), line(5)] },
  });
}

function setup(fake: FakeStripe, pageSize = 2) {
  const clock = fakeClock(NOW);
  const sleep = async (ms: number) => clock.advance(ms);
  const rawStore = new InMemoryRawStore();
  const cursorStore = new InMemoryCursorStore();
  const events: ProgressEvent[] = [];
  // A small page size, so every list needs several pages.
  const paged: typeof fake.fetch = (url, init) =>
    fake.fetch(url.replace('limit=100', `limit=${pageSize}`), init);
  const newClient = () =>
    createStripeDataClient({
      credentials: { kind: 'direct-key', key: fakeTestKey() },
      fetch: paged,
      clock,
      sleep,
      maxRetries: 0,
    });
  const run = (syncRunId = 'run_1', outOfTime?: () => boolean) =>
    runStripeFirstLoad({
      outOfTime,
      companyId,
      client: newClient(),
      rawStore,
      cursorStore,
      syncRunId,
      clock,
      onProgress: (e) => void events.push(e),
    });
  return { clock, rawStore, cursorStore, events, run };
}

const idsOf = async (store: InMemoryRawStore, objectType: string) =>
  (await store.listLatest({ companyId, source: 'stripe', objectType })).map((r) => r.sourceId).sort();

describe('Stripe first load', () => {
  it('pages through every object type and stores an exact raw copy of each', async () => {
    const fake = account();
    const t = setup(fake);
    const result = await t.run();

    expect(result.counts).toEqual({
      customer: 7,
      product: 2,
      price: 3,
      coupon: 0,
      subscription: 4, // status=all: the cancelled one is included
      invoice: 5, // the one older than 24 months is not
      charge: 5,
      refund: 1,
      payout: 2,
      balance_transaction: 6,
      dispute: 0,
      credit_note: 1,
    });
    expect(result.windowStart).toBe(firstLoadWindowStart(NOW));
    expect(new Date(result.windowStart * 1000).toISOString()).toBe('2024-11-01T00:00:00.000Z');
    expect(await idsOf(t.rawStore, 'subscription')).toContain('sub_cancelled');
    expect(await idsOf(t.rawStore, 'invoice')).not.toContain('in_old');

    // Exact copy: the stored payload equals what the API sent.
    const stored = await t.rawStore.latest({
      companyId,
      source: 'stripe',
      objectType: 'customer',
      sourceId: 'cus_0003',
    });
    expect(stored?.payload).toEqual(fake.data.lists.customers?.find((c) => c.id === 'cus_0003'));
    expect(stored).toMatchObject({ version: 1, syncRunId: 'run_1', deleted: false });

    // Only standing objects skip the window; events in time carry created[gte].
    const urlOf = (path: string) => fake.calls.find((c) => c.url.includes(`/v1/${path}?`))?.url ?? '';
    expect(urlOf('invoices')).toContain(`created%5Bgte%5D=${result.windowStart}`);
    expect(urlOf('customers')).not.toContain('created');
    expect(urlOf('subscriptions')).toContain('status=all');

    expect(fake.nonGetCalls).toHaveLength(0);
    expect(fake.calls.every((c) => c.method === 'GET')).toBe(true);
    expect(await isStripeFirstLoadComplete(t.cursorStore, companyId)).toBe(true);
  });

  it('pages through the lines of an invoice with more than one page of lines', async () => {
    const t = setup(account());
    await t.run();
    // Lines 1–2 are embedded in the invoice; 3–5 come from /invoices/in_big/lines.
    expect(await idsOf(t.rawStore, 'invoice_line')).toEqual(['in_big/il_3', 'in_big/il_4', 'in_big/il_5']);
  });

  it('running it twice stores nothing twice', async () => {
    const t = setup(account());
    const first = await t.run();
    const versions = t.rawStore.all().length;
    await t.cursorStore.clearJob({ companyId, source: 'stripe', job: FIRST_LOAD_JOB });
    const second = await t.run('run_2');
    expect(second.inserted).toBe(0);
    expect(second.unchanged).toBe(first.inserted - 3); // the 3 extra invoice lines are not counted as objects
    expect(t.rawStore.all()).toHaveLength(versions);
  });

  it('a killed run resumes exactly where it stopped', async () => {
    const fake = account();
    const t = setup(fake);

    // Kill the connection on the 14th request: the second page of invoices.
    fake.intercept((_call, n) => {
      if (n === 14) throw new Error('process killed');
      return null;
    });
    await expect(t.run()).rejects.toThrow('process killed');
    fake.intercept(null);

    const killedAt = fake.calls[13]?.url ?? '';
    expect(killedAt).toContain('/v1/invoices');
    const saved = await t.cursorStore.get({
      companyId,
      source: 'stripe',
      job: FIRST_LOAD_JOB,
      step: 'invoice',
    });
    const customersDone = await t.cursorStore.get({
      companyId,
      source: 'stripe',
      job: FIRST_LOAD_JOB,
      step: 'customer',
    });
    expect(customersDone).toMatchObject({ done: true, count: 7 });
    expect(saved).toMatchObject({ done: false, cursor: 'in_0004', count: 2 });
    expect(await isStripeFirstLoadComplete(t.cursorStore, companyId)).toBe(false);

    const callsBefore = fake.calls.length;
    const resumed = await t.run('run_2');

    // Finished steps are skipped without a single request.
    expect(resumed.skipped).toEqual(['customer', 'product', 'price', 'coupon', 'subscription']);
    const after = fake.calls.slice(callsBefore);
    expect(after.some((c) => /\/v1\/(customers|products|prices|coupons|subscriptions)\?/.test(c.url))).toBe(
      false,
    );
    // The first request of the resume is the very request that was killed.
    expect(after[0]?.url).toBe(killedAt);

    // The end state equals an uninterrupted run: same objects, each stored once.
    const cleanFake = account();
    const clean = setup(cleanFake);
    const cleanResult = await clean.run();
    expect(resumed.counts).toEqual(cleanResult.counts);
    for (const spec of [...STRIPE_OBJECTS.map((o) => o.type), 'invoice_line'])
      expect(await idsOf(t.rawStore, spec)).toEqual(await idsOf(clean.rawStore, spec));
    expect(t.rawStore.all().length).toBe(clean.rawStore.all().length);
    expect(t.rawStore.all().every((r) => r.version === 1)).toBe(true);
    // No request was wasted: killed attempt + resume = clean run + the one request that was killed.
    expect(fake.calls.length).toBe(cleanFake.calls.length + 1);
  });

  it('stops when its time is up and goes on from there, reading nothing twice', async () => {
    const fake = account();
    const t = setup(fake);
    const parts = [];
    for (;;) {
      let checks = 0;
      parts.push(await t.run('run_1', () => ++checks >= 3));
      if (parts.at(-1)!.done) break;
      expect(parts.length).toBeLessThan(50);
    }
    expect(parts.length).toBeGreaterThan(3);
    const wholeFake = account();
    const whole = setup(wholeFake);
    const wholeResult = await whole.run();
    expect(wholeResult.done).toBe(true);
    expect(parts.at(-1)!.counts).toEqual(wholeResult.counts);
    expect(t.rawStore.all().map((r) => [r.objectType, r.sourceId, r.version])).toEqual(
      whole.rawStore.all().map((r) => [r.objectType, r.sourceId, r.version]),
    );
    expect(fake.calls.length).toBe(wholeFake.calls.length);
  });

  it('keeps the same 24-month window when a load resumes in a later month', async () => {
    const fake = account();
    const t = setup(fake);
    fake.intercept((_call, n) => {
      if (n === 14) throw new Error('process killed');
      return null;
    });
    await expect(t.run()).rejects.toThrow();
    fake.intercept(null);
    t.clock.set(Date.UTC(2026, 11, 3)); // resumed in December
    const before = fake.calls.length;
    await t.run();
    const invoiceCalls = fake.calls.slice(before).filter((c) => c.url.includes('/v1/invoices?'));
    expect(invoiceCalls.length).toBeGreaterThan(0);
    expect(invoiceCalls.every((c) => c.url.includes(`created%5Bgte%5D=${firstLoadWindowStart(NOW)}`))).toBe(
      true,
    );
  });
});
