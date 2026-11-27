import { actionItem, type ActionItemDescriptor } from '../shared/items';
import type { RawRecord } from '../shared/stores';
import { arr, bool, idOf, isJsonObject, num, obj, str, type JsonObject } from '../shared/types';
import { INVOICE_LINE_TYPE } from './objects';

/**
 * S6.4 · Raw → cleaned. Turns the raw Stripe copies (`raw_records`) into the cleaned rows of
 * docs/data/canonical-shapes.md, which S5.2 stored in the `stripe_*` tables. Pure functions: no
 * network, no database, no clock. The rows are exactly the canonical shape (no `synced_at`: the
 * writer adds it).
 *
 * Rules:
 * - Money stays in whole cents. Dates are the UTC day a Stripe timestamp falls on.
 * - `id` is built from Stripe's ID (`stripe:invoice:in_…`, `stripe:il:il_…`, `stripe:bt:txn_…`), so
 *   it is the same on every sync. References hold these ids.
 * - History is kept in the raw store (append-only). A cleaned row carries the raw `version` it came
 *   from, and a deletion sets `deleted_at` instead of removing the row (S6.4.2). A void invoice is
 *   kept with status `void`.
 * - `livemode` is copied, and non-USD rows keep their currency; nothing is dropped here. Whether a
 *   row counts in a sum is `countsInSums` (S6.4.3, S6.4.4).
 * - Both invoice shapes are read (ADR-0072): the older one (`line.price`, `line.type`,
 *   `invoice.subscription`, `invoice.tax`) and the one the pinned version `2026-10-28.endive`
 *   answers with (`line.pricing.price_details`, `line.parent.*_details`,
 *   `invoice.parent.subscription_details`, `invoice.total_taxes`).
 */

// --- the cleaned rows ---------------------------------------------------------------------------

interface BaseRow {
  id: string;
  company_id: string;
  source: 'stripe';
  source_id: string;
  currency: string;
  raw_ref: string;
  version: number;
  deleted_at: string | null;
  livemode: boolean;
}

export interface StripeCustomerRow extends BaseRow {
  name: string | null;
  created_date: string;
}
export interface StripeProductRow extends BaseRow {
  name: string;
}
export interface StripePriceRow extends BaseRow {
  product_id: string;
  unit_amount_cents: number | null;
  price_type: 'recurring' | 'one_time';
  interval: StripeInterval | null;
  interval_count: number | null;
}
export interface StripeSubscriptionRow extends BaseRow {
  customer_id: string;
  status: string;
  price_id: string | null;
  quantity: number;
  start_date: string;
  canceled_date: string | null;
  ended_date: string | null;
  discount_percent_off: number | null;
}
export interface StripeInvoiceRow extends BaseRow {
  customer_id: string;
  subscription_id: string | null;
  number: string | null;
  status: 'draft' | 'open' | 'paid' | 'uncollectible' | 'void';
  invoice_date: string;
  paid_date: string | null;
  subtotal_cents: number;
  discount_cents: number;
  tax_cents: number;
  total_cents: number;
}
export interface StripeInvoiceLineRow extends BaseRow {
  invoice_id: string;
  customer_id: string;
  subscription_id: string | null;
  price_id: string | null;
  product_id: string | null;
  line_type: 'subscription' | 'invoiceitem';
  is_recurring: boolean;
  proration: boolean;
  quantity: number;
  amount_cents: number;
  discount_cents: number;
  amount_net_cents: number;
  period_start_date: string;
  period_end_date: string;
  interval: StripeInterval | null;
  interval_count: number | null;
}
export interface StripeChargeRow extends BaseRow {
  customer_id: string | null;
  invoice_id: string | null;
  amount_cents: number;
  amount_refunded_cents: number;
  status: 'succeeded' | 'failed' | 'pending';
  charge_date: string;
  failure_code: string | null;
}
export interface StripeRefundRow extends BaseRow {
  charge_id: string | null;
  amount_cents: number;
  status: string;
  refund_date: string;
}
export interface StripePayoutRow extends BaseRow {
  amount_cents: number;
  status: string;
  created_date: string;
  arrival_date: string | null;
}
export interface StripeBalanceTransactionRow extends BaseRow {
  type: string;
  amount_cents: number;
  fee_cents: number;
  net_cents: number;
  created_date: string;
  available_on_date: string | null;
  source_object_id: string | null;
  payout_id: string | null;
}

export type StripeInterval = 'day' | 'week' | 'month' | 'year';

/** The cleaned rows, by table. */
export interface StripeCleanBatch {
  stripe_customers: StripeCustomerRow[];
  stripe_products: StripeProductRow[];
  stripe_prices: StripePriceRow[];
  stripe_subscriptions: StripeSubscriptionRow[];
  stripe_invoices: StripeInvoiceRow[];
  stripe_invoice_lines: StripeInvoiceLineRow[];
  stripe_charges: StripeChargeRow[];
  stripe_refunds: StripeRefundRow[];
  stripe_payouts: StripePayoutRow[];
  stripe_balance_transactions: StripeBalanceTransactionRow[];
}
export type StripeCleanTable = keyof StripeCleanBatch;

export const STRIPE_CLEAN_TABLES: readonly StripeCleanTable[] = [
  'stripe_customers',
  'stripe_products',
  'stripe_prices',
  'stripe_subscriptions',
  'stripe_invoices',
  'stripe_invoice_lines',
  'stripe_charges',
  'stripe_refunds',
  'stripe_payouts',
  'stripe_balance_transactions',
];

export const emptyStripeBatch = (): StripeCleanBatch => ({
  stripe_customers: [],
  stripe_products: [],
  stripe_prices: [],
  stripe_subscriptions: [],
  stripe_invoices: [],
  stripe_invoice_lines: [],
  stripe_charges: [],
  stripe_refunds: [],
  stripe_payouts: [],
  stripe_balance_transactions: [],
});

// --- what the cleaner is given ------------------------------------------------------------------

export interface StripeCleanContext {
  /** The company the rows belong to (`companies.id`). */
  companyId: string;
  /**
   * The mode of the connection. Used for objects that carry no `livemode` of their own (balance
   * transactions). The practice sandbox is test mode: false.
   */
  livemode: boolean;
  /** Currency for objects without one (a new customer, a product). V1: `usd`. */
  homeCurrency?: string;
  /** Where the exact raw copy is, for `raw_ref`. Default: `raw_records/<raw id>#<source id>`. */
  rawRefOf?: (record: RawRecord) => string;
  /**
   * The raw prices by Stripe ID. The newer invoice-line shape names the price but not its type or
   * interval, so the cleaner looks them up here.
   */
  prices?: ReadonlyMap<string, JsonObject>;
  /**
   * Which payout each balance transaction was paid out in (Stripe ID → payout ID). Stripe does not
   * put this on the transaction; it comes from listing a payout's transactions. Unknown: null.
   */
  payoutOfBalanceTransaction?: ReadonlyMap<string, string>;
  /** Raw `invoice_line` records: an invoice's lines beyond the first page (S6.2.1). */
  extraInvoiceLines?: readonly RawRecord[];
}

/** Why a raw copy could not be cleaned. The raw copy stays; the row is left out and reported. */
export interface StripeCleanProblem {
  objectType: string;
  sourceId: string;
  version: number;
  reason: string;
}

export interface StripeCleanResult {
  rows: StripeCleanBatch;
  problems: StripeCleanProblem[];
  /** Raw types with no cleaned table (coupons, disputes, credit notes, events): stored raw only. */
  rawOnly: number;
}

class CleanError extends Error {}

// --- small readers ------------------------------------------------------------------------------

const ref = (type: string, id: string | null): string | null => (id ? `stripe:${type}:${id}` : null);

/** A Stripe timestamp (seconds) → the UTC day, `YYYY-MM-DD`. */
export function utcDay(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}
const dayOrNull = (seconds: number | null): string | null => (seconds === null ? null : utcDay(seconds));

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new CleanError(`missing ${what}`);
  return value;
}
const cents = (o: unknown, key: string): number => {
  const v = need(num(o, key), key);
  if (!Number.isInteger(v)) throw new CleanError(`${key} is not whole cents`);
  return v;
};
const centsOr0 = (o: unknown, key: string): number => (num(o, key) === null ? 0 : cents(o, key));
const sumAmounts = (items: unknown[]): number =>
  items.reduce<number>((total, item) => total + (num(item, 'amount') ?? 0), 0);
const currencyOf = (o: unknown, ctx: StripeCleanContext): string =>
  (str(o, 'currency') ?? ctx.homeCurrency ?? 'usd').toLowerCase();

function intervalOf(recurring: JsonObject | null): {
  interval: StripeInterval | null;
  interval_count: number | null;
} {
  if (!recurring) return { interval: null, interval_count: null };
  const interval = str(recurring, 'interval');
  if (interval !== 'day' && interval !== 'week' && interval !== 'month' && interval !== 'year')
    throw new CleanError(`unknown interval ${String(interval)}`);
  return { interval, interval_count: num(recurring, 'interval_count') ?? 1 };
}

// --- one object type each -----------------------------------------------------------------------

interface RowMeta {
  ctx: StripeCleanContext;
  record: RawRecord;
  /** The payload whose fields are read: the newest full copy (a deletion may be a stub). */
  payload: JsonObject;
  rawRef: string;
  deletedAt: string | null;
}

function base(m: RowMeta, type: string, prefix = type): BaseRow {
  const sourceId = m.record.sourceId;
  return {
    id: `stripe:${prefix}:${sourceId}`,
    company_id: m.ctx.companyId,
    source: 'stripe',
    source_id: sourceId,
    currency: currencyOf(m.payload, m.ctx),
    raw_ref: m.rawRef,
    version: m.record.version,
    deleted_at: m.deletedAt,
    livemode: bool(m.payload, 'livemode') ?? m.ctx.livemode,
  };
}

function customer(m: RowMeta): StripeCustomerRow {
  return {
    ...base(m, 'customer'),
    name: str(m.payload, 'name'),
    created_date: utcDay(need(num(m.payload, 'created'), 'created')),
  };
}

function product(m: RowMeta): StripeProductRow {
  return { ...base(m, 'product'), name: need(str(m.payload, 'name'), 'name') };
}

function price(m: RowMeta): StripePriceRow {
  const type = str(m.payload, 'type');
  if (type !== 'recurring' && type !== 'one_time') throw new CleanError(`unknown price type ${String(type)}`);
  return {
    ...base(m, 'price'),
    product_id: need(ref('product', idOf(m.payload.product)), 'product'),
    unit_amount_cents: num(m.payload, 'unit_amount'),
    price_type: type,
    ...intervalOf(type === 'recurring' ? obj(m.payload, 'recurring') : null),
  };
}

/** A percent discount on the subscription today: the older `discount`, or expanded `discounts`. */
function percentOff(sub: JsonObject): number | null {
  const fromDiscount = (d: unknown): number | null => {
    if (!isJsonObject(d)) return null; // an unexpanded `di_…` ID says nothing about the coupon
    const coupon = obj(d, 'coupon') ?? obj(obj(d, 'source'), 'coupon');
    return num(coupon, 'percent_off');
  };
  const legacy = fromDiscount(sub.discount);
  if (legacy !== null) return legacy;
  for (const d of arr(sub, 'discounts')) {
    const p = fromDiscount(d);
    if (p !== null) return p;
  }
  return null;
}

function subscription(m: RowMeta): StripeSubscriptionRow {
  const item = arr(obj(m.payload, 'items'), 'data')[0];
  return {
    ...base(m, 'subscription'),
    customer_id: need(ref('customer', idOf(m.payload.customer)), 'customer'),
    status: need(str(m.payload, 'status'), 'status'),
    price_id: ref('price', idOf(obj(item, 'price'))),
    quantity: num(item, 'quantity') ?? 1,
    start_date: utcDay(need(num(m.payload, 'start_date'), 'start_date')),
    canceled_date: dayOrNull(num(m.payload, 'canceled_at')),
    ended_date: dayOrNull(num(m.payload, 'ended_at')),
    discount_percent_off: percentOff(m.payload),
  };
}

const INVOICE_STATUSES = ['draft', 'open', 'paid', 'uncollectible', 'void'] as const;

function invoiceSubscriptionId(inv: JsonObject): string | null {
  return idOf(inv.subscription) ?? idOf(obj(obj(inv, 'parent'), 'subscription_details')?.subscription);
}

function invoice(m: RowMeta): StripeInvoiceRow {
  const status = str(m.payload, 'status');
  if (!INVOICE_STATUSES.includes(status as StripeInvoiceRow['status']))
    throw new CleanError(`unknown invoice status ${String(status)}`);
  const tax = num(m.payload, 'tax') ?? sumAmounts(arr(m.payload, 'total_taxes'));
  return {
    ...base(m, 'invoice'),
    customer_id: need(ref('customer', idOf(m.payload.customer)), 'customer'),
    subscription_id: ref('subscription', invoiceSubscriptionId(m.payload)),
    number: str(m.payload, 'number'),
    status: status as StripeInvoiceRow['status'],
    invoice_date: utcDay(need(num(m.payload, 'created'), 'created')),
    paid_date: dayOrNull(num(obj(m.payload, 'status_transitions'), 'paid_at')),
    subtotal_cents: cents(m.payload, 'subtotal'),
    discount_cents: sumAmounts(arr(m.payload, 'total_discount_amounts')),
    tax_cents: tax,
    total_cents: cents(m.payload, 'total'),
  };
}

/** One invoice line, in either shape. */
function invoiceLine(
  m: RowMeta,
  line: JsonObject,
  inv: JsonObject,
  invoiceSourceId: string,
): StripeInvoiceLineRow {
  const lineId = need(str(line, 'id'), 'line id');
  const parent = obj(line, 'parent');
  const subDetails = obj(parent, 'subscription_item_details');
  const priceDetails = obj(obj(line, 'pricing'), 'price_details');

  // The line's type: `type` in the older shape, `parent.type` in the newer one.
  const parentType = str(parent, 'type');
  const lineType =
    str(line, 'type') ??
    (parentType === 'subscription_item_details'
      ? 'subscription'
      : parentType === 'invoice_item_details'
        ? 'invoiceitem'
        : null);
  if (lineType !== 'subscription' && lineType !== 'invoiceitem')
    throw new CleanError(`unknown line type on ${lineId}`);

  // The price: embedded in the older shape; named in the newer one and looked up.
  const embedded = obj(line, 'price');
  const priceId = idOf(line.price) ?? idOf(priceDetails?.price);
  const priceObj = embedded ?? (priceId ? (m.ctx.prices?.get(priceId) ?? null) : null);
  if (priceId && !priceObj) throw new CleanError(`price ${priceId} not found for ${lineId}`);
  const productId = idOf(priceObj?.product) ?? idOf(priceDetails?.product);
  const recurring = str(priceObj, 'type') === 'recurring' ? obj(priceObj, 'recurring') : null;

  const amount = cents(line, 'amount');
  const discount = sumAmounts(arr(line, 'discount_amounts'));
  const period = obj(line, 'period');
  return {
    id: `stripe:il:${lineId}`,
    company_id: m.ctx.companyId,
    source: 'stripe',
    source_id: lineId,
    currency: currencyOf(line, m.ctx),
    raw_ref: m.rawRef,
    // A line has no history of its own at Stripe: it carries the version of the raw copy it came in.
    version: m.record.version,
    deleted_at: m.deletedAt,
    livemode: bool(line, 'livemode') ?? bool(inv, 'livemode') ?? m.ctx.livemode,
    invoice_id: `stripe:invoice:${invoiceSourceId}`,
    customer_id: need(ref('customer', idOf(inv.customer)), 'customer'),
    subscription_id: ref('subscription', idOf(line.subscription) ?? idOf(subDetails?.subscription)),
    price_id: ref('price', priceId),
    product_id: ref('product', productId),
    line_type: lineType,
    is_recurring: lineType === 'subscription' && recurring !== null,
    proration: bool(line, 'proration') ?? bool(subDetails, 'proration') ?? false,
    quantity: num(line, 'quantity') ?? 1,
    amount_cents: amount,
    discount_cents: discount,
    amount_net_cents: amount - discount,
    period_start_date: utcDay(need(num(period, 'start'), 'period.start')),
    period_end_date: utcDay(need(num(period, 'end'), 'period.end')),
    ...intervalOf(recurring),
  };
}

const CHARGE_STATUSES = ['succeeded', 'failed', 'pending'] as const;

function charge(m: RowMeta): StripeChargeRow {
  const status = str(m.payload, 'status');
  if (!CHARGE_STATUSES.includes(status as StripeChargeRow['status']))
    throw new CleanError(`unknown charge status ${String(status)}`);
  return {
    ...base(m, 'charge'),
    customer_id: ref('customer', idOf(m.payload.customer)),
    // Newer API versions no longer put the invoice on the charge: null then.
    invoice_id: ref('invoice', idOf(m.payload.invoice)),
    amount_cents: cents(m.payload, 'amount'),
    amount_refunded_cents: centsOr0(m.payload, 'amount_refunded'),
    status: status as StripeChargeRow['status'],
    charge_date: utcDay(need(num(m.payload, 'created'), 'created')),
    failure_code: str(m.payload, 'failure_code'),
  };
}

function refund(m: RowMeta): StripeRefundRow {
  return {
    ...base(m, 'refund'),
    charge_id: ref('charge', idOf(m.payload.charge)),
    amount_cents: cents(m.payload, 'amount'),
    status: need(str(m.payload, 'status'), 'status'),
    refund_date: utcDay(need(num(m.payload, 'created'), 'created')),
  };
}

function payout(m: RowMeta): StripePayoutRow {
  return {
    ...base(m, 'payout'),
    amount_cents: cents(m.payload, 'amount'),
    status: need(str(m.payload, 'status'), 'status'),
    created_date: utcDay(need(num(m.payload, 'created'), 'created')),
    arrival_date: dayOrNull(num(m.payload, 'arrival_date')),
  };
}

/** Balance transaction types whose `source` is a row we keep, and that row's id prefix. */
const BALANCE_SOURCE_PREFIX: Record<string, string> = {
  charge: 'charge',
  payment: 'charge',
  refund: 'refund',
  payment_refund: 'refund',
  payout: 'payout',
};

function balanceTransaction(m: RowMeta): StripeBalanceTransactionRow {
  const type = need(str(m.payload, 'type'), 'type');
  const sourceId = idOf(m.payload.source);
  const prefix = BALANCE_SOURCE_PREFIX[type];
  const payoutId =
    type === 'payout' ? sourceId : (m.ctx.payoutOfBalanceTransaction?.get(m.record.sourceId) ?? null);
  return {
    ...base(m, 'balance_transaction', 'bt'),
    type,
    amount_cents: cents(m.payload, 'amount'),
    fee_cents: centsOr0(m.payload, 'fee'),
    net_cents: cents(m.payload, 'net'),
    created_date: utcDay(need(num(m.payload, 'created'), 'created')),
    available_on_date: dayOrNull(num(m.payload, 'available_on')),
    source_object_id: prefix ? ref(prefix, sourceId) : null,
    payout_id: ref('payout', payoutId),
  };
}

// --- putting it together ------------------------------------------------------------------------

const RAW_ONLY = new Set(['coupon', 'dispute', 'credit_note', 'event', INVOICE_LINE_TYPE]);

const defaultRawRef = (record: RawRecord): string => `raw_records/${record.id}#${record.sourceId}`;

/** A deletion copy can be a stub (`{ id, object, deleted: true }`): read fields from the newest full copy. */
function isStub(payload: JsonObject): boolean {
  return payload.deleted === true && Object.keys(payload).length <= 3;
}

/**
 * Clean one object from its raw history (oldest first, as `RawStore.history` returns it). The row
 * carries the newest version; a deleted object keeps its last full content and gets `deleted_at`.
 */
export function cleanStripeObject(
  history: readonly RawRecord[],
  ctx: StripeCleanContext,
  into: StripeCleanBatch = emptyStripeBatch(),
): StripeCleanBatch {
  const record = history[history.length - 1];
  if (!record) return into;
  const latest = isJsonObject(record.payload) ? record.payload : null;
  if (!latest) throw new CleanError('payload is not an object');
  const deleted = record.deleted || latest.deleted === true;
  const full = isStub(latest)
    ? [...history]
        .reverse()
        .map((r) => r.payload)
        .find((p): p is JsonObject => isJsonObject(p) && !isStub(p))
    : latest;
  if (!full) throw new CleanError('deleted before any full copy was stored');
  const m: RowMeta = {
    ctx,
    record,
    payload: full,
    rawRef: (ctx.rawRefOf ?? defaultRawRef)(record),
    deletedAt: deleted ? record.receivedAt : null,
  };

  switch (record.objectType) {
    case 'customer':
      into.stripe_customers.push(customer(m));
      break;
    case 'product':
      into.stripe_products.push(product(m));
      break;
    case 'price':
      into.stripe_prices.push(price(m));
      break;
    case 'subscription':
      into.stripe_subscriptions.push(subscription(m));
      break;
    case 'invoice': {
      into.stripe_invoices.push(invoice(m));
      const seen = new Set<string>();
      const lines: { line: JsonObject; meta: RowMeta }[] = [];
      for (const line of arr(obj(full, 'lines'), 'data'))
        if (isJsonObject(line)) lines.push({ line, meta: m });
      // Lines beyond the first page are their own raw records (`in_…/il_…`).
      for (const extra of ctx.extraInvoiceLines ?? []) {
        if (!extra.sourceId.startsWith(`${record.sourceId}/`) || !isJsonObject(extra.payload)) continue;
        lines.push({
          line: extra.payload,
          meta: { ...m, rawRef: (ctx.rawRefOf ?? defaultRawRef)(extra) },
        });
      }
      for (const { line, meta } of lines) {
        const id = str(line, 'id');
        if (!id || seen.has(id)) continue;
        seen.add(id);
        into.stripe_invoice_lines.push(invoiceLine(meta, line, full, record.sourceId));
      }
      break;
    }
    case 'charge':
      into.stripe_charges.push(charge(m));
      break;
    case 'refund':
      into.stripe_refunds.push(refund(m));
      break;
    case 'payout':
      into.stripe_payouts.push(payout(m));
      break;
    case 'balance_transaction':
      into.stripe_balance_transactions.push(balanceTransaction(m));
      break;
    default:
      throw new CleanError(`no cleaned table for ${record.objectType}`);
  }
  return into;
}

/**
 * Clean many objects. Each entry is one object's raw history (oldest first). Objects that cannot be
 * cleaned are reported in `problems` and left out; the others are still cleaned. Raw-only types are
 * counted and skipped.
 */
export function cleanStripeRecords(
  histories: Iterable<readonly RawRecord[]>,
  ctx: StripeCleanContext,
): StripeCleanResult {
  const rows = emptyStripeBatch();
  const problems: StripeCleanProblem[] = [];
  let rawOnly = 0;
  for (const history of histories) {
    const record = history[history.length - 1];
    if (!record) continue;
    if (RAW_ONLY.has(record.objectType)) {
      rawOnly += 1;
      continue;
    }
    // Clean into a scratch batch first, so a failure never leaves half an invoice behind.
    const scratch = emptyStripeBatch();
    try {
      cleanStripeObject(history, ctx, scratch);
    } catch (error) {
      if (!(error instanceof CleanError)) throw error;
      problems.push({
        objectType: record.objectType,
        sourceId: record.sourceId,
        version: record.version,
        reason: error.message,
      });
      continue;
    }
    for (const table of STRIPE_CLEAN_TABLES) (rows[table] as BaseRow[]).push(...scratch[table]);
  }
  return { rows, problems, rawOnly };
}

// --- test mode and non-USD (S6.4.3, S6.4.4) -----------------------------------------------------

/** What the company says about test-mode records (`company.is_test_company`). */
export interface CompanyCountingSettings {
  /** True only for the practice company: its Stripe is a sandbox, so test-mode records count. */
  isTestCompany: boolean;
}

/**
 * Whether a cleaned row counts in a sum. Rows are always stored; this decides what is added up.
 * - a deleted row never counts;
 * - a non-USD row never counts (it is stored and flagged);
 * - a test-mode row counts only for a test company (the practice company).
 */
export function countsInSums(
  row: Pick<BaseRow, 'currency' | 'livemode' | 'deleted_at'>,
  company: CompanyCountingSettings,
): boolean {
  if (row.deleted_at !== null) return false;
  if (row.currency !== 'usd') return false;
  return row.livemode || company.isTestCompany;
}

/**
 * The "Action required" items a cleaned batch raises (consumed by S13): test-mode records left out
 * of a real company's numbers (Low), and non-USD records left out of every company's (Medium).
 */
export function stripeCleaningItems(
  rows: StripeCleanBatch,
  companyId: string,
  company: CompanyCountingSettings,
): ActionItemDescriptor[] {
  let testMode = 0;
  let nonUsd = 0;
  for (const table of STRIPE_CLEAN_TABLES)
    for (const row of rows[table] as BaseRow[]) {
      if (row.deleted_at !== null) continue;
      if (row.currency !== 'usd') nonUsd += 1;
      else if (!row.livemode && !company.isTestCompany) testMode += 1;
    }
  const items: ActionItemDescriptor[] = [];
  if (testMode > 0)
    items.push(
      actionItem({
        code: 'test-mode-records-ignored',
        companyId,
        source: 'stripe',
        title: 'Some Stripe test records were left out',
        message: `${testMode} Stripe records were made in test mode. They are kept, but not counted in your numbers.`,
        details: { count: testMode },
      }),
    );
  if (nonUsd > 0)
    items.push(
      actionItem({
        code: 'non-usd-records',
        companyId,
        source: 'stripe',
        title: 'Some Stripe records are not in US dollars',
        message: `${nonUsd} Stripe records are in another currency. They are kept, but not counted: V1 adds up US dollars only.`,
        details: { count: nonUsd },
      }),
    );
  return items;
}
