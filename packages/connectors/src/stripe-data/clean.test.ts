import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { RawRecord } from '../shared/stores';
import type { JsonObject } from '../shared/types';
import {
  cleanStripeObject,
  cleanStripeRecords,
  countsInSums,
  STRIPE_CLEAN_TABLES,
  stripeCleaningItems,
  type StripeCleanContext,
} from './clean';

// The practice company: raw Stripe files and the cleaned rows they must become (S5.4, S5.5.3).
const FIXTURES = fileURLToPath(new URL('../../../../fixtures/practice-company/', import.meta.url));
const readJson = (path: string): unknown => JSON.parse(readFileSync(FIXTURES + path, 'utf8'));
const rawList = (file: string): JsonObject[] => {
  const json = readJson(`stripe/${file}.json`) as JsonObject[] | { data: JsonObject[] };
  return Array.isArray(json) ? json : json.data;
};

/** Raw file → raw type, as the first load stores them. */
const RAW_FILES: Record<string, string> = {
  customers: 'customer',
  products: 'product',
  prices: 'price',
  coupons: 'coupon',
  subscriptions: 'subscription',
  invoices: 'invoice',
  charges: 'charge',
  refunds: 'refund',
  payouts: 'payout',
  balance_transactions: 'balance_transaction',
};
const FILE_OF = Object.fromEntries(Object.entries(RAW_FILES).map(([file, type]) => [type, file]));

let nextId = 1;
const raw = (objectType: string, payload: JsonObject, over: Partial<RawRecord> = {}): RawRecord => ({
  id: String(nextId++),
  companyId: 'practice-company',
  source: 'stripe',
  objectType,
  sourceId: String(payload.id),
  payload,
  hash: 'h',
  version: 1,
  syncRunId: 'run-1',
  receivedAt: '2026-11-27T00:00:00.000Z',
  sourceTimestamp: 1_795_000_000,
  deleted: false,
  ...over,
});

describe('cleanStripeRecords on the practice company (golden)', () => {
  const histories: RawRecord[][] = [];
  for (const [file, type] of Object.entries(RAW_FILES))
    for (const payload of rawList(file)) histories.push([raw(type, payload)]);

  // The practice files say which balance transactions each payout paid out (in its metadata).
  const payoutOf = new Map<string, string>();
  for (const p of rawList('payouts'))
    for (const bt of String((p.metadata as JsonObject).balance_transactions).split(','))
      payoutOf.set(bt, String(p.id));

  const ctx: StripeCleanContext = {
    companyId: 'practice-company',
    livemode: false,
    rawRefOf: (r) => `stripe/${FILE_OF[r.objectType]}.json#${r.sourceId}`,
    payoutOfBalanceTransaction: payoutOf,
  };
  const result = cleanStripeRecords(histories, ctx);

  it('cleans every raw object without a problem; coupons stay raw only', () => {
    expect(result.problems).toEqual([]);
    expect(result.rawOnly).toBe(rawList('coupons').length);
  });

  it.each(STRIPE_CLEAN_TABLES)('%s matches the answer key row for row', (table) => {
    const expected = readJson(`canonical/${table}.json`) as JsonObject[];
    const byId = (rows: { id: string }[]) => [...rows].sort((a, b) => a.id.localeCompare(b.id));
    expect(byId(result.rows[table] as unknown as { id: string }[])).toEqual(
      byId(expected as unknown as { id: string }[]),
    );
  });
});

// --- the shape the pinned API version answers with (2026-10-28.endive) ------------------------

const recurringPrice: JsonObject = {
  id: 'price_new',
  object: 'price',
  currency: 'usd',
  livemode: true,
  product: 'prod_new',
  type: 'recurring',
  recurring: { interval: 'year', interval_count: 1 },
  unit_amount: 120000,
};

const newShapeInvoice = (over: JsonObject = {}): JsonObject => ({
  id: 'in_new',
  object: 'invoice',
  created: 1_793_491_200, // 2026-11-01 UTC
  currency: 'usd',
  customer: 'cus_new',
  livemode: true,
  number: 'NEW-0001',
  status: 'paid',
  status_transitions: { paid_at: 1_793_577_600 },
  parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_new' } },
  subtotal: 120000,
  total: 108900,
  total_discount_amounts: [{ amount: 12000, discount: 'di_1' }],
  total_taxes: [{ amount: 900 }],
  lines: {
    object: 'list',
    has_more: false,
    data: [
      {
        id: 'il_new',
        object: 'line_item',
        amount: 120000,
        currency: 'usd',
        livemode: true,
        discount_amounts: [{ amount: 12000, discount: 'di_1' }],
        parent: {
          type: 'subscription_item_details',
          subscription_item_details: { subscription: 'sub_new', proration: false },
        },
        pricing: { type: 'price_details', price_details: { price: 'price_new', product: 'prod_new' } },
        period: { start: 1_793_491_200, end: 1_825_027_200 },
        quantity: 1,
      },
      {
        id: 'il_setup',
        object: 'line_item',
        amount: 5000,
        currency: 'usd',
        livemode: true,
        discount_amounts: [],
        parent: { type: 'invoice_item_details', invoice_item_details: { invoice_item: 'ii_1' } },
        pricing: null,
        period: { start: 1_793_491_200, end: 1_793_491_200 },
        quantity: 1,
      },
    ],
  },
  ...over,
});

const liveCtx: StripeCleanContext = {
  companyId: 'co-1',
  livemode: true,
  prices: new Map([['price_new', recurringPrice]]),
};

describe('cleanStripeObject on the newer shape', () => {
  it('reads the subscription, price, tax and discounts from the newer fields', () => {
    const rows = cleanStripeObject([raw('invoice', newShapeInvoice())], liveCtx);
    expect(rows.stripe_invoices[0]).toMatchObject({
      id: 'stripe:invoice:in_new',
      subscription_id: 'stripe:subscription:sub_new',
      invoice_date: '2026-11-01',
      paid_date: '2026-11-02',
      subtotal_cents: 120000,
      discount_cents: 12000,
      tax_cents: 900,
      total_cents: 108900,
      livemode: true,
    });
    const [sub, setup] = rows.stripe_invoice_lines;
    expect(sub).toMatchObject({
      id: 'stripe:il:il_new',
      line_type: 'subscription',
      is_recurring: true,
      price_id: 'stripe:price:price_new',
      product_id: 'stripe:product:prod_new',
      subscription_id: 'stripe:subscription:sub_new',
      amount_cents: 120000,
      discount_cents: 12000,
      amount_net_cents: 108000,
      interval: 'year',
      interval_count: 1,
      period_start_date: '2026-11-01',
      period_end_date: '2027-11-01',
    });
    expect(setup).toMatchObject({
      line_type: 'invoiceitem',
      is_recurring: false,
      price_id: null,
      product_id: null,
      interval: null,
    });
  });

  it('reports a line whose price is unknown, and leaves the whole invoice out', () => {
    const result = cleanStripeRecords([[raw('invoice', newShapeInvoice())]], {
      ...liveCtx,
      prices: new Map(),
    });
    expect(result.rows.stripe_invoices).toEqual([]);
    expect(result.rows.stripe_invoice_lines).toEqual([]);
    expect(result.problems).toEqual([
      expect.objectContaining({
        objectType: 'invoice',
        sourceId: 'in_new',
        reason: expect.stringContaining('price_new'),
      }),
    ]);
  });

  it('adds the lines stored beyond the first page, once each', () => {
    const extra = raw(
      'invoice_line',
      { ...(newShapeInvoice().lines as { data: JsonObject[] }).data[1], id: 'il_page2' },
      { sourceId: 'in_new/il_page2' },
    );
    const other = raw('invoice_line', { id: 'il_other' }, { sourceId: 'in_other/il_other' });
    const rows = cleanStripeObject([raw('invoice', newShapeInvoice())], {
      ...liveCtx,
      extraInvoiceLines: [extra, other],
    });
    expect(rows.stripe_invoice_lines.map((l) => l.source_id)).toEqual(['il_new', 'il_setup', 'il_page2']);
  });

  it('reads a percent discount from an expanded discount, and none from a bare ID', () => {
    const sub = (discounts: unknown[]): JsonObject => ({
      id: 'sub_new',
      object: 'subscription',
      customer: 'cus_new',
      status: 'active',
      start_date: 1_793_491_200,
      canceled_at: null,
      ended_at: null,
      livemode: true,
      currency: 'usd',
      discounts,
      items: { data: [{ price: recurringPrice, quantity: 3 }] },
    });
    const expanded = cleanStripeObject(
      [raw('subscription', sub([{ id: 'di_1', source: { coupon: { percent_off: 25 } } }]))],
      liveCtx,
    );
    expect(expanded.stripe_subscriptions[0]).toMatchObject({ discount_percent_off: 25, quantity: 3 });
    const bare = cleanStripeObject([raw('subscription', sub(['di_1']))], liveCtx);
    expect(bare.stripe_subscriptions[0]?.discount_percent_off).toBeNull();
  });
});

describe('history is kept (S6.4.2)', () => {
  it('an edited object carries the newest version', () => {
    const v1 = raw('customer', { id: 'cus_1', object: 'customer', name: 'Old', created: 1_793_491_200 });
    const v2 = raw(
      'customer',
      { id: 'cus_1', object: 'customer', name: 'New', created: 1_793_491_200 },
      { version: 2 },
    );
    const row = cleanStripeObject([v1, v2], liveCtx).stripe_customers[0];
    expect(row).toMatchObject({ name: 'New', version: 2, deleted_at: null });
  });

  it('a deletion stub keeps the last full content and marks the row deleted', () => {
    const v1 = raw('customer', { id: 'cus_1', object: 'customer', name: 'Kept', created: 1_793_491_200 });
    const stub = raw(
      'customer',
      { id: 'cus_1', object: 'customer', deleted: true },
      { version: 2, deleted: true, receivedAt: '2026-11-20T10:00:00.000Z' },
    );
    const row = cleanStripeObject([v1, stub], liveCtx).stripe_customers[0];
    expect(row).toMatchObject({ name: 'Kept', version: 2, deleted_at: '2026-11-20T10:00:00.000Z' });
  });

  it('a void invoice is kept with its status', () => {
    const rows = cleanStripeObject([raw('invoice', newShapeInvoice({ status: 'void' }))], liveCtx);
    expect(rows.stripe_invoices[0]).toMatchObject({ status: 'void', deleted_at: null });
  });

  it('a stub with no full copy before it is reported, not guessed', () => {
    const stub = raw('customer', { id: 'cus_9', object: 'customer', deleted: true }, { deleted: true });
    const result = cleanStripeRecords([[stub]], liveCtx);
    expect(result.problems[0]?.reason).toMatch(/deleted before any full copy/);
  });
});

describe('test mode and non-USD (S6.4.3, S6.4.4)', () => {
  const row = (over: Partial<{ currency: string; livemode: boolean; deleted_at: string | null }>) => ({
    currency: 'usd',
    livemode: true,
    deleted_at: null,
    ...over,
  });

  it('a real company counts live USD rows only', () => {
    const real = { isTestCompany: false };
    expect(countsInSums(row({}), real)).toBe(true);
    expect(countsInSums(row({ livemode: false }), real)).toBe(false);
    expect(countsInSums(row({ currency: 'eur' }), real)).toBe(false);
    expect(countsInSums(row({ deleted_at: '2026-11-01T00:00:00Z' }), real)).toBe(false);
  });

  it('the practice company counts its test-mode rows, but still never non-USD ones', () => {
    const practice = { isTestCompany: true };
    expect(countsInSums(row({ livemode: false }), practice)).toBe(true);
    expect(countsInSums(row({ livemode: false, currency: 'gbp' }), practice)).toBe(false);
  });

  it('non-USD rows are stored with their currency, and both cases raise an item', () => {
    const eur = cleanStripeObject(
      [
        raw('charge', {
          id: 'ch_eur',
          object: 'charge',
          amount: 500,
          currency: 'EUR',
          status: 'succeeded',
          created: 1_793_491_200,
          livemode: true,
        }),
      ],
      liveCtx,
    );
    const test = cleanStripeObject(
      [
        raw('charge', {
          id: 'ch_test',
          object: 'charge',
          amount: 700,
          currency: 'usd',
          status: 'succeeded',
          created: 1_793_491_200,
          livemode: false,
        }),
      ],
      liveCtx,
      eur,
    );
    expect(test.stripe_charges.map((c) => [c.source_id, c.currency, c.livemode])).toEqual([
      ['ch_eur', 'eur', true],
      ['ch_test', 'usd', false],
    ]);
    const items = stripeCleaningItems(test, 'co-1', { isTestCompany: false });
    expect(items.map((i) => [i.code, i.severity, i.details.count])).toEqual([
      ['test-mode-records-ignored', 'Low', 1],
      ['non-usd-records', 'Medium', 1],
    ]);
    expect(stripeCleaningItems(test, 'co-1', { isTestCompany: true }).map((i) => i.code)).toEqual([
      'non-usd-records',
    ]);
  });
});
