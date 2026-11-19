import type { FactUnit } from './types';

/**
 * The metrics the AI CFO may ask for. Names follow docs/reference/engine-rules-digest.md.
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
  projected_runway_months: {
    label: 'how long your cash lasts on the forecast',
    term: 'Projected Cash Runway',
    unit: 'months',
    definition: 'The number of forecast months until projected cash first runs out.',
  },
  cash_out_month: {
    label: 'the month cash is projected to run out',
    term: 'cash-out month',
    unit: 'date',
    definition: 'The first forecast month in which projected cash runs out.',
  },
  current_runway_months: {
    label: 'how long your cash lasts at the recent pace',
    term: 'Current Runway',
    unit: 'months',
    definition: 'Cash in the bank divided by the six-month average Net Cash Burn.',
  },
  lowest_projected_balance: {
    label: 'the lowest projected cash balance',
    term: 'lowest projected balance',
    unit: 'cents',
    definition: 'The smallest month-end cash balance anywhere in the forecast.',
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
    definition: 'Operating money out minus operating money in, with all financing left out.',
  },
  net_cash_burn: {
    label: 'how much cash went down',
    term: 'Net Cash Burn',
    unit: 'cents',
    definition: 'Cash Burn minus Cash Revenue. This is the burn that runway uses.',
  },
  net_cash_burn_6mo_avg: {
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
  monthly_gross_revenue: {
    label: 'revenue on the books',
    term: 'monthly gross revenue',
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
  stripe_reported_mrr: {
    label: "Stripe's own monthly recurring revenue figure",
    term: 'Stripe-reported MRR',
    unit: 'cents',
    definition: "The figure Stripe's dashboard shows, kept only to explain any gap.",
  },
  mrr_gap_vs_stripe: {
    label: 'the gap between our figure and Stripe’s',
    term: 'MRR gap',
    unit: 'cents',
    definition: 'Our MRR minus the figure Stripe reports, worked out by the engine.',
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
    unit: 'bps',
    definition: 'Churned MRR divided by the prior month-end MRR.',
  },
  customer_churn_rate: {
    label: 'the share of customers lost',
    term: 'customer churn rate',
    unit: 'bps',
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
    unit: 'bps',
    definition: "The largest customer's MRR divided by total MRR.",
  },
  top5_concentration: {
    label: 'how much of your subscription revenue comes from your five biggest customers',
    term: 'top-five concentration',
    unit: 'bps',
    definition: "The five largest customers' MRR divided by total MRR.",
  },
  recurring_expense: {
    label: 'spending that repeats every month',
    term: 'recurring expense',
    unit: 'cents',
    definition: 'Expenses on accounts with activity in at least three of the last six complete months.',
  },
  revenue_growth_rate: {
    label: 'the monthly revenue growth the forecast uses',
    term: 'revenue growth rate',
    unit: 'bps',
    definition: 'The average month-over-month change in revenue, after the growth cap.',
  },
  burn_growth_rate: {
    label: 'the monthly spending growth the forecast uses',
    term: 'burn growth rate',
    unit: 'bps',
    definition: 'The average month-over-month change in Gross Burn, after the growth cap.',
  },
  projected_cash: {
    label: 'projected cash at month end',
    term: 'projected ending cash',
    unit: 'cents',
    definition: 'The prior month-end cash minus the projected net burn for the month.',
  },
} as const satisfies Record<string, MetricInfo>;

export type MetricName = keyof typeof METRICS;
export const METRIC_NAMES = Object.keys(METRICS) as MetricName[];

/** Change facts the engine saves beside a monthly metric: `net_cash_burn.change_mom`. */
export const CHANGE_SUFFIXES = {
  change_mom: { label: 'change from the month before', unit: 'cents' },
  change_mom_pct: { label: 'percentage change from the month before', unit: 'bps' },
} as const;

export function isMetricName(x: unknown): x is MetricName {
  return typeof x === 'string' && Object.hasOwn(METRICS, x);
}

/** Label and term for a metric or one of its change facts. */
export function describeMetric(metric: string): { label: string; term?: string } {
  const [base, suffix] = metric.split('.') as [string, string | undefined];
  const info = isMetricName(base) ? METRICS[base] : undefined;
  if (!info) return { label: metric.replaceAll('_', ' ') };
  if (suffix && suffix in CHANGE_SUFFIXES) {
    const change = CHANGE_SUFFIXES[suffix as keyof typeof CHANGE_SUFFIXES];
    return { label: `${change.label} in ${info.label}`, term: `${info.term} change` };
  }
  return { label: info.label, term: info.term };
}
