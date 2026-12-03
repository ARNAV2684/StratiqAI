/**
 * MRR, ARR, churn, expansion and concentration from Stripe invoice lines (rules.md sections 5 and 6;
 * owner's Q2; ADR-0043, ADR-0055).
 */
import { guardRows } from './guard';
import { compareIds } from './ledger';
import { divRound, shareBp, sum } from './money';
import { countedStripeRows } from './stripe-rows';
import type {
  Company,
  IsoDate,
  StripeCustomer,
  StripeInvoice,
  StripeInvoiceLine,
  StripeProduct,
  StripeSubscription,
} from './types';

export interface MrrPart {
  id: string;
  name: string;
  value: number;
  sources: string[];
}

export interface MrrSnapshot {
  /** The day the snapshot is taken: a month's last day, or the as-of date for the current month. */
  date: IsoDate;
  total: number;
  arr: number;
  sources: string[];
  /** Customers with MRR above zero, by customer ID. */
  byCustomer: MrrPart[];
  /** By product (plan). */
  byPlan: MrrPart[];
  /** By subscription (its name is the customer's): what the comparison with Stripe's figure starts from (S8.6.1). */
  bySubscription: MrrPart[];
  /** Subscriptions that count on the date but whose lines could not all be used. Never approximated. */
  coverageGaps: {
    subscription_id: string;
    reason: 'unsupported_interval' | 'no_invoice_line';
    line_ids: string[];
  }[];
}

export interface MrrInputs {
  company: Company;
  stripeCustomers: readonly StripeCustomer[];
  stripeProducts: readonly StripeProduct[];
  stripeSubscriptions: readonly StripeSubscription[];
  stripeInvoices: readonly StripeInvoice[];
  stripeInvoiceLines: readonly StripeInvoiceLine[];
}

/** How many months one billing interval lasts, or null for weekly and daily prices, which V1 does not normalise. */
export function intervalMonths(interval: string | null, count: number | null): number | null {
  if (interval === 'month') return count ?? 1;
  if (interval === 'year') return 12 * (count ?? 1);
  return null;
}

/** A reusable calculator: build once, take a snapshot on any date. */
export function mrrCalculator(inputs: MrrInputs): (date: IsoDate) => MrrSnapshot {
  const { company } = inputs;
  const subscriptions = countedStripeRows(
    company,
    guardRows('mrr', 'stripe_subscriptions', inputs.stripeSubscriptions),
  ).sort((a, b) => compareIds(a.id, b.id));
  const invoiceById = new Map(
    countedStripeRows(company, guardRows('mrr', 'stripe_invoices', inputs.stripeInvoices))
      // Arnav, 19 Nov 2026 (ADR-0043): an invoice Stripe gave up on still counts while the
      // subscription is active. Failed payments don't change MRR; the subscription's end date does.
      .filter((i) => i.status === 'paid' || i.status === 'open' || i.status === 'uncollectible')
      .map((i) => [i.id, i]),
  );
  const linesBySubscription = new Map<string, StripeInvoiceLine[]>();
  for (const line of countedStripeRows(
    company,
    guardRows('mrr', 'stripe_invoice_lines', inputs.stripeInvoiceLines),
  )) {
    if (
      !line.is_recurring ||
      line.proration ||
      line.subscription_id === null ||
      !invoiceById.has(line.invoice_id)
    )
      continue;
    const list = linesBySubscription.get(line.subscription_id);
    if (list) list.push(line);
    else linesBySubscription.set(line.subscription_id, [line]);
  }
  const customerName = new Map(
    guardRows('mrr', 'stripe_customers', inputs.stripeCustomers).map((c) => [c.id, c.name]),
  );
  const productName = new Map(
    guardRows('mrr', 'stripe_products', inputs.stripeProducts).map((p) => [p.id, p.name]),
  );

  return (date) => {
    const byCustomer = new Map<string, MrrPart>();
    const byPlan = new Map<string, MrrPart>();
    const bySubscription = new Map<string, MrrPart>();
    const coverageGaps: MrrSnapshot['coverageGaps'] = [];
    const bump = (map: Map<string, MrrPart>, id: string, name: string, value: number, source: string) => {
      const part = map.get(id) ?? { id, name, value: 0, sources: [] };
      part.value += value;
      part.sources.push(source);
      map.set(id, part);
    };

    for (const subscription of subscriptions) {
      // Started, and not ended before the day. Ending on the day itself still counts.
      if (subscription.start_date > date) continue;
      if (subscription.ended_date !== null && subscription.ended_date < date) continue;
      const covering = (linesBySubscription.get(subscription.id) ?? []).filter(
        (l) => l.period_start_date <= date && date < l.period_end_date,
      );
      if (covering.length === 0) {
        coverageGaps.push({ subscription_id: subscription.id, reason: 'no_invoice_line', line_ids: [] });
        continue;
      }
      // When more than one invoice covers the day, the latest invoice wins.
      let latest = covering[0]!.invoice_id;
      for (const line of covering) {
        const a = invoiceById.get(line.invoice_id)!;
        const b = invoiceById.get(latest)!;
        if (
          a.invoice_date > b.invoice_date ||
          (a.invoice_date === b.invoice_date && compareIds(a.id, b.id) > 0)
        )
          latest = line.invoice_id;
      }
      const unsupported: string[] = [];
      for (const line of covering
        .filter((l) => l.invoice_id === latest)
        .sort((a, b) => compareIds(a.id, b.id))) {
        const months = intervalMonths(line.interval, line.interval_count);
        if (months === null) {
          unsupported.push(line.id);
          continue;
        }
        const monthly = divRound(line.amount_net_cents, months);
        bump(
          byCustomer,
          line.customer_id,
          customerName.get(line.customer_id) ?? line.customer_id,
          monthly,
          line.id,
        );
        bump(
          bySubscription,
          subscription.id,
          customerName.get(line.customer_id) ?? line.customer_id,
          monthly,
          line.id,
        );
        const plan = line.product_id ?? 'unknown';
        bump(byPlan, plan, productName.get(plan) ?? plan, monthly, line.id);
      }
      if (unsupported.length > 0)
        coverageGaps.push({
          subscription_id: subscription.id,
          reason: 'unsupported_interval',
          line_ids: unsupported,
        });
    }

    const order = (map: Map<string, MrrPart>) => [...map.values()].sort((a, b) => compareIds(a.id, b.id));
    const customers = order(byCustomer);
    const total = sum(customers.map((c) => c.value));
    return {
      date,
      total,
      arr: 12 * total,
      sources: customers.flatMap((c) => c.sources),
      byCustomer: customers,
      byPlan: order(byPlan),
      bySubscription: order(bySubscription),
      coverageGaps,
    };
  };
}

export interface MrrMovement {
  previousMrr: number;
  newMrr: number;
  expansionMrr: number;
  contractionMrr: number;
  churnedMrr: number;
  /** Customers with MRR above zero now. */
  activeCustomers: number;
  customersLost: number;
  /** Churned MRR ÷ previous MRR, in basis points. Null when there was no MRR before. */
  mrrChurnRateBp: number | null;
  /** Customers lost ÷ customers before, in basis points. Null when there were none before. */
  customerChurnRateBp: number | null;
  /** Largest customer ÷ total, in basis points. Null when MRR is zero. */
  topCustomerBp: number | null;
  /** The three largest customers ÷ total (S13.5.3; Arnav, 30 Nov 2026: "Top 3 bring in over half"). */
  topThreeBp: number | null;
  /** The five largest customers ÷ total. */
  topFiveBp: number | null;
  /** The customers that churned. */
  churnedCustomerIds: string[];
}

/** Compare a snapshot with the one before it. Pass null when there is no earlier snapshot. */
export function mrrMovement(previous: MrrSnapshot | null, current: MrrSnapshot): MrrMovement {
  const before = new Map((previous?.byCustomer ?? []).filter((c) => c.value > 0).map((c) => [c.id, c.value]));
  const now = new Map(current.byCustomer.filter((c) => c.value > 0).map((c) => [c.id, c.value]));
  let newMrr = 0;
  let expansionMrr = 0;
  let contractionMrr = 0;
  let churnedMrr = 0;
  const churnedCustomerIds: string[] = [];
  for (const [id, value] of now) {
    const was = before.get(id);
    if (was === undefined) newMrr += value;
    else if (value > was) expansionMrr += value - was;
    else contractionMrr += was - value;
  }
  for (const [id, was] of before)
    if (!now.has(id)) {
      churnedMrr += was;
      churnedCustomerIds.push(id);
    }
  const previousMrr = sum([...before.values()]);
  const largest = [...now.values()].sort((a, b) => b - a);
  const total = sum(largest);
  return {
    previousMrr,
    newMrr,
    expansionMrr,
    contractionMrr,
    churnedMrr,
    activeCustomers: now.size,
    customersLost: churnedCustomerIds.length,
    // With no earlier snapshot there is nothing to churn from.
    mrrChurnRateBp: previous === null ? null : shareBp(churnedMrr, previousMrr),
    customerChurnRateBp: previous === null ? null : shareBp(churnedCustomerIds.length, before.size),
    topCustomerBp: shareBp(largest[0] ?? 0, total),
    topThreeBp: shareBp(sum(largest.slice(0, 3)), total),
    topFiveBp: shareBp(sum(largest.slice(0, 5)), total),
    churnedCustomerIds: churnedCustomerIds.sort(compareIds),
  };
}

/** Stripe rows a live company ignores because they are test mode (rules.md 1.9). */
export function testModeIgnored(inputs: MrrInputs): number {
  if (inputs.company.is_test_company) return 0;
  const count = (table: string, rows: readonly { livemode: boolean }[]) =>
    guardRows('test_mode_notice', table, rows).filter((r) => !r.livemode).length;
  return (
    count('stripe_subscriptions', inputs.stripeSubscriptions) +
    count('stripe_invoices', inputs.stripeInvoices) +
    count('stripe_invoice_lines', inputs.stripeInvoiceLines)
  );
}
