import {
  emptyStripeBatch,
  InMemoryCursorStore,
  InMemoryEventLedger,
  InMemoryRawStore,
  InMemorySecretStore,
  saveStripeDirectKeyConnection,
  STRIPE_CLEAN_TABLES,
  type StripeCleanBatch,
} from '@stratiq/connectors/stripe-data';
import { createFakeStripe, fakeClock, fakeTestKey, type FakeStripe } from '@stratiq/connectors/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  catchUpStripe,
  cleanStripeCompany,
  linkStripePayouts,
  loadStripeObjectType,
  loadStripeObjectTypeInParts,
  planStripeSync,
  StripeNotConnectedError,
  type StripeSyncDeps,
  type StripeSyncTarget,
} from './sync';

// 1 Nov 2026, 00:00 UTC.
const NOV_1 = 1_793_491_200;
const DAY = 86_400;

/** A tiny Stripe account: one customer on a monthly plan, one paid invoice, one payout. */
function account() {
  const price = {
    id: 'price_m',
    object: 'price',
    currency: 'usd',
    livemode: false,
    product: 'prod_m',
    type: 'recurring',
    recurring: { interval: 'month', interval_count: 1 },
    unit_amount: 90000,
  };
  return {
    lists: {
      customers: [{ id: 'cus_1', object: 'customer', name: 'Keystone Ops', created: NOV_1, livemode: false }],
      products: [{ id: 'prod_m', object: 'product', name: 'Starter', livemode: false }],
      prices: [price],
      coupons: [],
      subscriptions: [
        {
          id: 'sub_1',
          object: 'subscription',
          customer: 'cus_1',
          status: 'active',
          currency: 'usd',
          livemode: false,
          start_date: NOV_1,
          canceled_at: null,
          ended_at: null,
          discounts: [
            { id: 'di_1', object: 'discount', source: { coupon: { id: 'LAUNCH20', percent_off: 20 } } },
          ],
          items: { data: [{ price, quantity: 1 }] },
        },
      ],
      invoices: [
        {
          id: 'in_1',
          object: 'invoice',
          created: NOV_1,
          currency: 'usd',
          customer: 'cus_1',
          livemode: false,
          number: 'K-1',
          status: 'paid',
          status_transitions: { paid_at: NOV_1 },
          parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_1' } },
          subtotal: 90000,
          total: 72000,
          total_discount_amounts: [{ amount: 18000 }],
          total_taxes: [],
          lines: {
            object: 'list',
            has_more: false,
            data: [
              {
                id: 'il_1',
                object: 'line_item',
                amount: 90000,
                currency: 'usd',
                livemode: false,
                discount_amounts: [{ amount: 18000 }],
                parent: {
                  type: 'subscription_item_details',
                  subscription_item_details: { subscription: 'sub_1', proration: false },
                },
                pricing: { type: 'price_details', price_details: { price: 'price_m', product: 'prod_m' } },
                period: { start: NOV_1, end: NOV_1 + 30 * DAY },
                quantity: 1,
              },
            ],
          },
        },
      ],
      charges: [
        {
          id: 'ch_1',
          object: 'charge',
          amount: 72000,
          currency: 'usd',
          status: 'succeeded',
          created: NOV_1,
          livemode: false,
        },
      ],
      refunds: [],
      payouts: [
        {
          id: 'po_1',
          object: 'payout',
          amount: 69882,
          currency: 'usd',
          status: 'paid',
          created: NOV_1 + 2 * DAY,
          arrival_date: NOV_1 + 3 * DAY,
          livemode: false,
        },
      ],
      balance_transactions: [
        {
          id: 'txn_po',
          object: 'balance_transaction',
          type: 'payout',
          amount: -69882,
          fee: 0,
          net: -69882,
          currency: 'usd',
          created: NOV_1 + 2 * DAY,
          available_on: NOV_1 + 2 * DAY,
          source: 'po_1',
          _payout: 'po_1',
        },
        {
          id: 'txn_ch',
          object: 'balance_transaction',
          type: 'charge',
          amount: 72000,
          fee: 2118,
          net: 69882,
          currency: 'usd',
          created: NOV_1,
          available_on: NOV_1 + 2 * DAY,
          source: 'ch_1',
          _payout: 'po_1',
        },
      ],
      disputes: [],
      credit_notes: [],
      events: [] as Record<string, unknown>[],
    },
  };
}

class MemorySink {
  rows: StripeCleanBatch = emptyStripeBatch();
  progressSeen: Record<string, number>[] = [];
  async progress(_runId: string, counts: Record<string, number>) {
    this.progressSeen.push(counts);
  }
  async writeClean(rows: StripeCleanBatch) {
    // Upsert by id, like the database writer.
    const written: Record<string, number> = {};
    for (const table of STRIPE_CLEAN_TABLES) {
      const byId = new Map((this.rows[table] as { id: string }[]).map((r) => [r.id, r]));
      for (const row of rows[table] as { id: string }[]) byId.set(row.id, row);
      (this.rows[table] as unknown[]) = [...byId.values()];
      written[table] = rows[table].length;
    }
    return written;
  }
}

describe('a Stripe data sync on the practice sandbox shape (fake Stripe, in-memory stores)', () => {
  let stripe: FakeStripe;
  let deps: StripeSyncDeps;
  let sink: MemorySink;
  let clock: ReturnType<typeof fakeClock>;
  const target: StripeSyncTarget = { companyId: 'co-1', syncRunId: 'run-1', livemode: false };

  beforeEach(async () => {
    stripe = createFakeStripe(account());
    clock = fakeClock((NOV_1 + 10 * DAY) * 1000);
    sink = new MemorySink();
    const secrets = new InMemorySecretStore();
    await saveStripeDirectKeyConnection({
      companyId: 'co-1',
      userId: '',
      key: fakeTestKey('rk'),
      secrets,
      nowIso: 'x',
    });
    deps = {
      rawStore: new InMemoryRawStore(),
      cursorStore: new InMemoryCursorStore(),
      eventLedger: new InMemoryEventLedger(),
      secrets,
      sink,
      fetch: stripe.fetch,
      clock,
      sleep: async () => {},
    };
  });

  async function firstLoad() {
    const plan = await planStripeSync(deps, 'co-1');
    expect(plan.mode).toBe('first-load');
    const counts: Record<string, number> = {};
    if (plan.mode === 'first-load')
      for (const type of plan.steps)
        counts[type] = (await loadStripeObjectType(deps, target, type, counts)).count;
    return counts;
  }

  it('first load → payouts → cleaned rows, reading only', async () => {
    const counts = await firstLoad();
    expect(counts).toMatchObject({
      customer: 1,
      subscription: 1,
      invoice: 1,
      payout: 1,
      balance_transaction: 2,
    });
    expect(sink.progressSeen.at(-1)).toMatchObject({ balance_transaction: 2 });

    expect(await linkStripePayouts(deps, target)).toEqual({ payouts: 1, read: 1 });
    const { problems } = await cleanStripeCompany(deps, target);
    expect(problems).toEqual([]);

    expect(sink.rows.stripe_invoice_lines).toEqual([
      expect.objectContaining({
        id: 'stripe:il:il_1',
        is_recurring: true,
        amount_net_cents: 72000,
        interval: 'month',
      }),
    ]);
    expect(sink.rows.stripe_subscriptions[0]).toMatchObject({ discount_percent_off: 20 });
    expect(sink.rows.stripe_balance_transactions.map((b) => [b.id, b.payout_id])).toEqual(
      expect.arrayContaining([
        ['stripe:bt:txn_po', 'stripe:payout:po_1'],
        ['stripe:bt:txn_ch', 'stripe:payout:po_1'],
      ]),
    );
    // Discounts were asked for expanded.
    expect(
      stripe.calls.some(
        (c) => c.url.includes('subscriptions') && c.url.includes('expand%5B%5D=data.discounts'),
      ),
    ).toBe(true);
    expect(stripe.nonGetCalls).toEqual([]);
    expect(await planStripeSync(deps, 'co-1')).toEqual({ mode: 'catch-up' });
  });

  it('a paid payout is read once; later syncs skip it', async () => {
    await firstLoad();
    await linkStripePayouts(deps, target);
    expect(await linkStripePayouts(deps, target)).toEqual({ payouts: 1, read: 0 });
  });

  it("the catch-up applies a change from Stripe's events, and cleaning picks it up", async () => {
    await firstLoad();
    await cleanStripeCompany(deps, target);
    const renamed = { ...account().lists.customers[0], name: 'Keystone Operations' };
    stripe.data.lists.events = [
      {
        id: 'evt_1',
        object: 'event',
        type: 'customer.updated',
        created: NOV_1 + 10 * DAY + 5,
        data: { object: renamed },
      },
    ];
    clock.advance(3600_000);
    const outcome = await catchUpStripe(deps, target);
    expect(outcome).toMatchObject({ status: 'ok', eventsRead: 1, applied: 1 });
    await cleanStripeCompany(deps, target);
    expect(sink.rows.stripe_customers[0]).toMatchObject({ name: 'Keystone Operations', version: 2 });
    // The same event again (a webhook and the nightly run) changes nothing.
    expect(await catchUpStripe(deps, target)).toMatchObject({ status: 'ok', applied: 0 });
    expect(stripe.nonGetCalls).toEqual([]);
  });

  it('one kind of object that takes long is split into steps that go on where the last one stopped', async () => {
    const customers = Array.from({ length: 5 }, (_, i) => ({
      id: `cus_${i}`,
      object: 'customer',
      name: `Customer ${i}`,
      created: NOV_1,
      livemode: false,
    }));
    const slow = createFakeStripe({ ...account(), lists: { ...account().lists, customers } });
    // One customer a page, and 90 seconds a page.
    const fetch: StripeSyncDeps['fetch'] = (url, init) => {
      clock.advance(90_000);
      return slow.fetch(url.replace('limit=100', 'limit=1'), init);
    };
    const steps: string[] = [];
    const run = async <T>(id: string, fn: () => Promise<T>): Promise<T> => (steps.push(id), fn());
    const loaded = await loadStripeObjectTypeInParts(run, { ...deps, fetch }, target, 'customer', {});
    expect(loaded).toMatchObject({ type: 'customer', count: 5, inserted: 5, done: true });
    expect(steps).toEqual(['load-customer', 'load-customer-part-2', 'load-customer-part-3']);
    expect(slow.calls).toHaveLength(5);
  });

  it('a gap longer than Stripe keeps events starts the first load again', async () => {
    await firstLoad();
    clock.advance(31 * DAY * 1000);
    expect(await catchUpStripe(deps, target)).toEqual({ status: 'reloading' });
    expect((await planStripeSync(deps, 'co-1')).mode).toBe('first-load');
  });

  it('a company with no Stripe connection is refused before any request', async () => {
    const before = stripe.calls.length;
    await expect(
      loadStripeObjectType(deps, { ...target, companyId: 'co-2' }, 'customer', {}),
    ).rejects.toBeInstanceOf(StripeNotConnectedError);
    expect(stripe.calls.length).toBe(before);
  });
});
