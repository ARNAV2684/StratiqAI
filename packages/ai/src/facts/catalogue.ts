import type { FactUnit } from './types';

/**
 * The metrics the AI CFO may ask for. Names and units are exactly the engine's (the answer key's
 * metric names, docs/data/answer-key-format.md; stabilization ST5). `ENGINE_TO_ADD` lists the few
 * the engine does not save yet; S8 adds them (docs/ai/engine-contract.md).
 * `label` is the plain-English name a founder reads first; `term` is the technical name second.
 */
export interface MetricInfo {
  label: string;
  term: string;
  unit: Exclude<FactUnit, 'text'>;
  /** One plain sentence on how the engine works it out. The AI may quote it; it holds no numbers. */
  definition: string;
}

export const METRICS = {
  available_cash: {
    label: 'cash in the bank',
    term: 'Available Cash',
    unit: 'cents',
    definition: 'The latest balance of every included bank account, added up.',
  },
  projected_runway_months_from_now: {
    label: 'how many months your cash lasts on the forecast',
    term: 'runway if trends continue',
    unit: 'count',
    definition: 'The number of forecast months until projected cash first reaches zero or below.',
  },
  projected_runway_month: {
    label: 'the month cash is projected to run out',
    term: 'cash-out month',
    unit: 'yyyymm',
    definition: 'The first forecast month whose ending cash is zero or below.',
  },
  cash_flow_positive_month: {
    label: 'the month the forecast turns cash-flow positive',
    term: 'cash-flow positive month',
    unit: 'yyyymm',
    definition:
      'When cash never runs out on the forecast: the first forecast month where more comes in than goes out (ADR-0101).',
  },
  current_runway_months: {
    label: 'how long your cash lasts at the recent pace',
    term: 'runway at today’s burn',
    unit: 'months_x100',
    definition:
      'Cash in the bank divided by the six-month average Net Cash Burn, cut down to two decimals, never rounded up.',
  },
  lowest_projected_balance_month: {
    label: 'the month of the lowest projected cash balance',
    term: 'lowest projected balance month',
    unit: 'yyyymm',
    definition: 'The forecast month with the smallest month-end cash balance.',
  },
  lowest_projected_balance: {
    label: 'the lowest projected cash balance',
    term: 'lowest projected balance',
    unit: 'cents',
    definition: 'The smallest month-end cash balance anywhere in the forecast.',
  },
  cash_month_end: {
    label: 'cash in the bank at the end of the month',
    term: 'month-end cash',
    unit: 'cents',
    definition: 'The balance of every included bank account on the last day of the month.',
  },
  net_income: {
    label: 'profit or loss on the books',
    term: 'Net Income',
    unit: 'cents',
    definition:
      'Income minus cost of goods sold and expenses, plus other income minus other expenses, from the profit and loss report.',
  },
  gross_burn: {
    label: 'what the business cost to run',
    term: 'Gross Burn',
    unit: 'cents',
    definition: 'Cost of goods sold plus operating expenses from the profit and loss report.',
  },
  cash_burn: {
    label: 'all money that left the bank',
    term: 'Cash Burn',
    unit: 'cents',
    definition:
      'Everything that left the bank accounts, including loan payments and owner distributions, but not card payments or transfers between your own accounts.',
  },
  operating_net_burn: {
    label: 'what running the business cost after the money it brought in',
    term: 'Operating Net Burn',
    unit: 'cents',
    definition:
      'Operating money out minus operating money in, with all financing and equipment purchases left out.',
  },
  net_cash_burn: {
    label: 'how much cash went down',
    term: 'Net Cash Burn',
    unit: 'cents',
    definition: 'Cash Burn minus Cash Revenue. This is the burn that runway uses.',
  },
  current_runway_average_net_cash_burn: {
    label: 'the average monthly cash drop over six months',
    term: 'six-month average Net Cash Burn',
    unit: 'cents',
    definition: 'The simple average of Net Cash Burn over the six latest complete months.',
  },
  cash_revenue: {
    label: 'money that came in',
    term: 'Cash Revenue',
    unit: 'cents',
    definition: 'Money in, leaving out transfers and financing.',
  },
  income: {
    label: 'revenue on the books',
    term: 'Income',
    unit: 'cents',
    definition: 'Total income on the profit and loss report for the month.',
  },
  mrr: {
    label: 'subscription revenue per month',
    term: 'MRR',
    unit: 'cents',
    definition:
      'Recurring subscription invoice lines net of discounts, with annual plans divided by twelve. Refunds and failed payments do not change it.',
  },
  stripe_style_mrr: {
    label: "monthly recurring revenue the way Stripe's dashboard counts it",
    term: 'Stripe-style MRR',
    unit: 'cents',
    definition:
      "Each active or past-due subscription's current price, with no discounts, kept only to explain any gap with our MRR.",
  },
  arr: {
    label: 'subscription revenue per year',
    term: 'ARR',
    unit: 'cents',
    definition: 'Twelve times MRR on the same date.',
  },
  churned_mrr: {
    label: 'subscription revenue lost to cancellations',
    term: 'Churned MRR',
    unit: 'cents',
    definition: 'The prior month-end MRR of customers whose last subscription ended.',
  },
  mrr_churn_rate: {
    label: 'the share of subscription revenue lost',
    term: 'MRR churn rate',
    unit: 'bp',
    definition: 'Churned MRR divided by the prior month-end MRR.',
  },
  customer_churn_rate: {
    label: 'the share of customers lost',
    term: 'customer churn rate',
    unit: 'bp',
    definition: 'Customers lost divided by the customers active at the start of the month.',
  },
  expansion_mrr: {
    label: 'extra subscription revenue from existing customers',
    term: 'Expansion MRR',
    unit: 'cents',
    definition: 'The increases in MRR among customers active in both months.',
  },
  contraction_mrr: {
    label: 'subscription revenue lost to downgrades',
    term: 'Contraction MRR',
    unit: 'cents',
    definition: 'The decreases in MRR among customers active in both months.',
  },
  active_customers: {
    label: 'paying customers',
    term: 'active customers',
    unit: 'count',
    definition: 'Distinct customers with at least one active subscription.',
  },
  top_customer_concentration: {
    label: 'how much of your subscription revenue comes from your biggest customer',
    term: 'top customer concentration',
    unit: 'bp',
    definition: "The largest customer's MRR divided by total MRR.",
  },
  top5_concentration: {
    label: 'how much of your subscription revenue comes from your five biggest customers',
    term: 'top-five concentration',
    unit: 'bp',
    definition: "The five largest customers' MRR divided by total MRR.",
  },
  new_mrr: {
    label: 'subscription revenue from new customers',
    term: 'New MRR',
    unit: 'cents',
    definition: 'The MRR of customers who had none before.',
  },
  history_months: {
    label: 'complete months of history used',
    term: 'history months',
    unit: 'count',
    definition: 'The complete months of data the run had.',
  },
  growth_revenue_raw: {
    label: 'the monthly revenue growth the forecast uses',
    term: 'revenue growth rate',
    unit: 'ppm',
    definition:
      'The average month-over-month change in income over the scenario’s window, before the growth caps are applied month by month.',
  },
  growth_cost_raw: {
    label: 'the monthly expense growth the forecast uses',
    term: 'expense growth rate',
    unit: 'ppm',
    definition:
      'The average month-over-month change in Gross Burn over the scenario’s window, before the growth caps are applied month by month.',
  },
  forecast_ending_cash: {
    label: 'projected cash at month end',
    term: 'projected ending cash',
    unit: 'cents',
    definition: 'The prior month-end cash minus the projected net burn for the month.',
  },
  stripe_mrr_gap: {
    label: 'the gap between our MRR and Stripe’s figure',
    term: 'MRR gap',
    unit: 'cents',
    definition:
      'The Stripe-style figure minus our MRR on the as-of date, saved by the engine (rules §12) and explained per subscription: discounts, price changes, subscriptions with no invoice, and ended ones.',
  },
} as const satisfies Record<string, MetricInfo>;

/**
 * Named facts (5 Dec 2026) · the saved families `find_name` reads, filed by the row's ID with the name as the
 * label (`cash_revenue_by_customer:qb:customer:42`). Not in `METRICS`: they are read by name, never asked for
 * whole. `label` says what one figure is, after the name.
 */
export const NAMED_FAMILIES = {
  cash_revenue_by_customer: {
    label: 'money in from this customer in the month',
    term: 'Cash Revenue by customer',
    unit: 'cents',
    definition:
      'The money this QuickBooks customer paid into the bank in the month: the Cash Revenue of the transactions that name them.',
  },
  cash_revenue_by_customer_12m: {
    label: 'money in from this customer over the last twelve complete months',
    term: 'Cash Revenue by customer, twelve months',
    unit: 'cents',
    definition:
      'The money this customer paid in over the latest twelve complete months (every complete month when there are fewer), added up by the engine.',
  },
  cash_month_end_by_account: {
    label: 'the balance of this bank account at the end of the month',
    term: 'month-end balance by account',
    unit: 'cents',
    definition:
      "The bank account's balance on the last day of the month, as the books' running balance gives it.",
  },
  available_cash_by_account: {
    label: 'the balance of this bank account on the as-of date',
    term: 'Available Cash by account',
    unit: 'cents',
    definition: "The bank account's latest balance on the run's as-of date.",
  },
  mrr_by_customer: {
    label: "this customer's subscription revenue per month",
    term: 'MRR by customer',
    unit: 'cents',
    definition:
      "The customer's recurring subscription invoice lines net of discounts, annual plans divided by twelve.",
  },
  mrr_by_plan: {
    label: "this plan's subscription revenue per month",
    term: 'MRR by plan',
    unit: 'cents',
    definition:
      "The plan's recurring subscription invoice lines net of discounts, annual plans divided by twelve.",
  },
  expense_by_vendor: {
    label: 'spending with this vendor in the month',
    term: 'expenses by vendor',
    unit: 'cents',
    definition: 'Cost of goods sold and expenses booked against this vendor in the month.',
  },
  expense_by_category: {
    label: 'spending in this account in the month',
    term: 'expenses by category',
    unit: 'cents',
    definition: 'Cost of goods sold, expenses and other expenses booked to this account in the month.',
  },
} as const satisfies Record<string, MetricInfo>;

export type NamedFamily = keyof typeof NAMED_FAMILIES;

export type MetricName = keyof typeof METRICS;
export const METRIC_NAMES = Object.keys(METRICS) as MetricName[];

/**
 * Metrics (and change facts) the AI reads that the engine does not save yet. S8 adds them; until then
 * a run simply has no rows for them and the tools say so. Kept in step with docs/ai/engine-contract.md.
 */
export const ENGINE_TO_ADD = ['<metric>.change_mom', '<metric>.change_mom_pct'] as const;

/** Change facts the engine saves beside a monthly metric: `net_cash_burn.change_mom`. */
export const CHANGE_SUFFIXES = {
  change_mom: { label: 'change from the month before', unit: 'cents' },
  change_mom_pct: { label: 'percentage change from the month before', unit: 'bp' },
} as const;

export function isMetricName(x: unknown): x is MetricName {
  return typeof x === 'string' && Object.hasOwn(METRICS, x);
}

/** Label and term for a metric or one of its change facts. */
export function describeMetric(metric: string): { label: string; term?: string } {
  const family = metric.includes(':') ? metric.slice(0, metric.indexOf(':')) : '';
  if (Object.hasOwn(NAMED_FAMILIES, family)) {
    const info = NAMED_FAMILIES[family as NamedFamily];
    return { label: info.label, term: info.term };
  }
  const [base, suffix] = metric.split('.') as [string, string | undefined];
  const info = isMetricName(base) ? METRICS[base] : undefined;
  if (!info) return { label: metric.replaceAll('_', ' ') };
  if (suffix && suffix in CHANGE_SUFFIXES) {
    const change = CHANGE_SUFFIXES[suffix as keyof typeof CHANGE_SUFFIXES];
    return { label: `${change.label} in ${info.label}`, term: `${info.term} change` };
  }
  return { label: info.label, term: info.term };
}
