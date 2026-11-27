import type { StripeParams } from './client';

/**
 * The Stripe objects we read (plan S6.2.1; owner's Q1 list plus coupons and credit notes).
 * Order matters: the things other objects point at come first.
 */
export interface StripeObjectSpec {
  /** Our name for the raw record's `objectType`. Matches Stripe's own `object` field. */
  type: StripeObjectType;
  /** The list endpoint under `/v1`. */
  path: string;
  /** Fixed list parameters. */
  params?: StripeParams;
  /**
   * True for things that happen at a point in time: the first load reads only the last 24 months
   * (`created[gte]`). False for standing records (customers, plans, subscriptions): all are read,
   * because a subscription started three years ago still bills today.
   */
  windowed: boolean;
}

export type StripeObjectType =
  | 'customer'
  | 'product'
  | 'price'
  | 'coupon'
  | 'subscription'
  | 'invoice'
  | 'charge'
  | 'refund'
  | 'payout'
  | 'balance_transaction'
  | 'dispute'
  | 'credit_note';

export const STRIPE_OBJECTS: readonly StripeObjectSpec[] = [
  { type: 'customer', path: 'customers', windowed: false },
  { type: 'product', path: 'products', windowed: false },
  { type: 'price', path: 'prices', windowed: false },
  { type: 'coupon', path: 'coupons', windowed: false },
  // `status=all` includes cancelled subscriptions: churn needs them.
  // `expand` brings each discount's coupon, so the cleaner can read a percent off (S6.4).
  {
    type: 'subscription',
    path: 'subscriptions',
    params: { status: 'all', expand: ['data.discounts'] },
    windowed: false,
  },
  { type: 'invoice', path: 'invoices', windowed: true },
  { type: 'charge', path: 'charges', windowed: true },
  { type: 'refund', path: 'refunds', windowed: true },
  { type: 'payout', path: 'payouts', windowed: true },
  { type: 'balance_transaction', path: 'balance_transactions', windowed: true },
  { type: 'dispute', path: 'disputes', windowed: true },
  { type: 'credit_note', path: 'credit_notes', windowed: true },
];

/** Extra raw type: an invoice's lines beyond the ones embedded in the invoice (more than one page). */
export const INVOICE_LINE_TYPE = 'invoice_line';
/** Raw type for the events themselves, kept for audit. */
export const EVENT_TYPE = 'event';

export const isStripeObjectType = (value: string): value is StripeObjectType =>
  STRIPE_OBJECTS.some((o) => o.type === value);

/**
 * The start of the first-load window: the first day of the month, `months` months before `nowMs`, in
 * UTC, as seconds. 24 whole months plus the current part-month.
 */
export function firstLoadWindowStart(nowMs: number, months = 24): number {
  const now = new Date(nowMs);
  return Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1) / 1000);
}
