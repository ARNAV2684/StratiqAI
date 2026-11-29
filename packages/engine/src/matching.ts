/**
 * S8.6 · Our numbers against what founders see in Stripe and QuickBooks (rules.md section 12, owner's
 * Q10). Nothing here changes a number: it compares, and says why the figures differ.
 */
import { guardRows } from './guard';
import { compareIds, type PnlMonth } from './ledger';
import { divRound } from './money';
import type { MrrSnapshot } from './mrr';
import { countedStripeRows } from './stripe-rows';
import type { EngineInputs, IsoMonth } from './types';

export type RevenueCheckReason = 'annual plan' | 'one-off charges' | 'timing';

/** One complete month: QuickBooks Income against MRR (S8.6.2). */
export interface RevenueCheckMonth {
  /** |Income − MRR|, cents. Null when MRR is zero (there is nothing to compare with). */
  gapCents: number | null;
  /** True when the gap is strictly more than 10% of MRR. */
  warn: boolean;
  /** Why, only when it warns. */
  reason: RevenueCheckReason | null;
  /** The invoice lines behind the reason (the yearly or one-off lines invoiced that month). */
  reasonSources: string[];
}

/** S8.6.2 · Per complete month; a month that warns is saved with its reason (Arnav: "Record it now, alert in S13"). */
export function computeRevenueCheck(
  inputs: Pick<EngineInputs, 'company' | 'stripeInvoices' | 'stripeInvoiceLines'>,
  complete: readonly IsoMonth[],
  mrr: Record<IsoMonth, MrrSnapshot>,
  pnl: Record<IsoMonth, PnlMonth>,
): Record<IsoMonth, RevenueCheckMonth> {
  const { company } = inputs;
  const invoiceMonth = new Map(
    countedStripeRows(company, guardRows('revenue_check', 'stripe_invoices', inputs.stripeInvoices)).map(
      (i) => [i.id, i.invoice_date.slice(0, 7)],
    ),
  );
  const yearly = new Map<IsoMonth, string[]>();
  const oneOff = new Map<IsoMonth, string[]>();
  for (const line of countedStripeRows(
    company,
    guardRows('revenue_check', 'stripe_invoice_lines', inputs.stripeInvoiceLines),
  )) {
    const month = invoiceMonth.get(line.invoice_id);
    if (month === undefined) continue;
    const into = line.is_recurring ? (line.interval === 'year' ? yearly : null) : oneOff;
    if (into) into.set(month, [...(into.get(month) ?? []), line.id]);
  }

  const out: Record<IsoMonth, RevenueCheckMonth> = {};
  for (const month of complete) {
    const total = mrr[month]!.total;
    if (total === 0) {
      out[month] = { gapCents: null, warn: false, reason: null, reasonSources: [] };
      continue;
    }
    const gap = Math.abs(pnl[month]!.income.value - total);
    // Strictly more than 10%, worked exactly (rules.md 1, fine print).
    const warn = gap * 10 > total;
    let reason: RevenueCheckReason | null = null;
    let reasonSources: string[] = [];
    if (warn) {
      if (yearly.has(month)) [reason, reasonSources] = ['annual plan', yearly.get(month)!];
      else if (oneOff.has(month)) [reason, reasonSources] = ['one-off charges', oneOff.get(month)!];
      else reason = 'timing';
    }
    out[month] = { gapCents: gap, warn, reason, reasonSources: [...reasonSources].sort(compareIds) };
  }
  return out;
}

/** Why one subscription's Stripe figure differs from ours (rules.md section 12). */
export type StripeMrrGapReason = 'discount' | 'price' | 'no_invoice' | 'ended';
export const STRIPE_MRR_GAP_REASONS: readonly StripeMrrGapReason[] = [
  'discount',
  'price',
  'no_invoice',
  'ended',
];

/** One part of one subscription's gap. Cents, Stripe's figure minus ours. */
export interface StripeMrrGapPart {
  subscriptionId: string;
  /** The customer's name, for the screen. */
  name: string;
  reason: StripeMrrGapReason;
  cents: number;
  sources: string[];
}

/** S8.6.1 · On the as-of date: Stripe-style MRR, ours, and every cent of the gap explained. */
export interface StripeMrrComparison {
  stripeStyleMrr: number;
  stripeStyleSources: string[];
  ourMrr: number;
  /** stripeStyleMrr − ourMrr. Equal, to the cent, to the sum of `parts`. */
  gapCents: number;
  /** Non-zero parts only, by subscription ID then reason. */
  parts: StripeMrrGapPart[];
}

/** Months in one billing interval; null for weekly or daily prices, which V1 does not normalise. */
function months(interval: string | null, count: number | null): number | null {
  if (interval === 'month') return count ?? 1;
  if (interval === 'year') return 12 * (count ?? 1);
  return null;
}

export function computeStripeMrrComparison(
  inputs: Pick<
    EngineInputs,
    'company' | 'stripeSubscriptions' | 'stripePrices' | 'stripeInvoiceLines' | 'stripeCustomers'
  >,
  asOf: MrrSnapshot,
): StripeMrrComparison {
  const { company } = inputs;
  const metric = 'stripe_mrr_comparison';
  const prices = new Map(
    countedStripeRows(company, guardRows(metric, 'stripe_prices', inputs.stripePrices)).map((p) => [p.id, p]),
  );
  const lines = new Map(
    guardRows(metric, 'stripe_invoice_lines', inputs.stripeInvoiceLines).map((l) => [l.id, l]),
  );
  const customerName = new Map(
    guardRows(metric, 'stripe_customers', inputs.stripeCustomers).map((c) => [c.id, c.name]),
  );
  const ours = new Map(asOf.bySubscription.map((s) => [s.id, s]));

  let stripeStyleMrr = 0;
  const stripeStyleSources: string[] = [];
  const parts: StripeMrrGapPart[] = [];
  for (const sub of countedStripeRows(
    company,
    guardRows(metric, 'stripe_subscriptions', inputs.stripeSubscriptions),
  ).sort((a, b) => compareIds(a.id, b.id))) {
    // Stripe's own figure: an active or past-due subscription's current price × quantity, a month's worth, no discounts.
    const counted = sub.status === 'active' || sub.status === 'past_due';
    const price = prices.get(sub.price_id);
    const per = price ? months(price.interval, price.interval_count) : null;
    const stripe =
      counted && price && per !== null ? divRound(price.unit_amount_cents * sub.quantity, per) : 0;
    if (counted && stripe !== 0) {
      stripeStyleMrr += stripe;
      stripeStyleSources.push(sub.id);
    }

    const our = ours.get(sub.id);
    const name = our?.name ?? customerName.get(sub.customer_id) ?? sub.customer_id;
    const add = (reason: StripeMrrGapReason, cents: number, sources: string[]) => {
      if (cents !== 0) parts.push({ subscriptionId: sub.id, name, reason, cents, sources });
    };
    if (our === undefined) {
      // We count no invoice line for it today; Stripe counts its price.
      add('no_invoice', stripe, [sub.id]);
    } else if (!counted) {
      // Stripe no longer counts it (it ended, or Stripe stopped billing it); its last invoice still covers today.
      add('ended', -our.value, [sub.id, ...our.sources]);
    } else {
      // Before discounts, the same lines our MRR uses, a month's worth each, rounded as ours are.
      let gross = 0;
      for (const id of our.sources) {
        const line = lines.get(id)!;
        gross += divRound(line.amount_cents, months(line.interval, line.interval_count)!);
      }
      add('price', stripe - gross, [sub.id, ...our.sources]);
      add('discount', gross - our.value, our.sources);
    }
  }
  const order = STRIPE_MRR_GAP_REASONS;
  parts.sort(
    (a, b) =>
      compareIds(a.subscriptionId, b.subscriptionId) || order.indexOf(a.reason) - order.indexOf(b.reason),
  );
  return {
    stripeStyleMrr,
    stripeStyleSources,
    ourMrr: asOf.total,
    gapCents: stripeStyleMrr - asOf.total,
    parts,
  };
}
