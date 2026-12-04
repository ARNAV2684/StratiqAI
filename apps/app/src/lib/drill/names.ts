/**
 * S9 chunk E · How the drawer names a saved number it shows ("Worked out from"): the word list's names
 * (`docs/design/vocabulary.md`), the month or "today", and the case. Words only; no figure is touched.
 */
const NAMES: Record<string, string> = {
  available_cash: 'Available Cash',
  cash_month_end: 'Month-end cash',
  income: 'Income',
  cogs: 'Cost of goods sold',
  expenses: 'Expenses',
  other_income: 'Other income',
  other_expenses: 'Other expenses',
  net_income: 'Net income',
  gross_burn: 'Gross Burn',
  cash_burn: 'Cash Burn',
  cash_revenue: 'Cash Revenue',
  operating_net_burn: 'Operating Net Burn',
  net_cash_burn: 'Net Cash Burn',
  mrr: 'MRR',
  arr: 'ARR',
  stripe_style_mrr: 'Stripe’s MRR',
  current_runway_average_net_cash_burn: '6-month average Net Cash Burn',
  current_runway_months: 'Runway at today’s burn',
  forecast_ending_cash: 'Ending cash',
  forecast_cash_revenue: 'Money in',
  forecast_cash_burn: 'Money out',
  forecast_net_burn: 'Net burn',
  growth_revenue_raw: 'Revenue growth',
  growth_cost_raw: 'Spending growth',
};

const CASES: Record<string, string> = { base: 'Base', best: 'Best', worst: 'Worst' };
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "Cash Burn, October 2026", "Available Cash, today", "Ending cash, November 2026 (Base)". */
export function numberName(n: { metric: string; period: string; scenario: string; label?: string }): string {
  const base = n.metric.replace(/:.*$/, '');
  const name = n.label || NAMES[base] || base.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const [y, m] = n.period.split('-');
  const when = n.period === 'as-of' ? 'today' : m ? `${MONTHS[Number(m) - 1] ?? m} ${y}` : n.period;
  const kase = CASES[n.scenario] ? ` (${CASES[n.scenario]})` : '';
  return `${name}, ${when}${kase}`;
}
