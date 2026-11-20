// Every metric Nova can explain: plain English first, finance term second, math on request.
import type { MetricId } from '@/state/app';
import { SERIES, SNAP } from './metrics';
import { money, months, monthsShort, pct } from './format';
import { BASE, SCENARIOS } from './projection';
import type { TraceId } from './trace';

export type Tone = 'gain' | 'warn' | 'risk' | 'arc';

export interface MetricDef {
  id: MetricId | string;
  tech: string; // finance term
  short: string; // founder label
  value: string;
  plain: string; // one-sentence plain English
  status: { tone: Tone; word: string };
  why: string;
  todo: string;
  math: string[];
  spark?: number[];
  investor?: boolean;
  trace?: TraceId;
}

const spark = (f: (p: (typeof SERIES)[number]) => number) => SERIES.map(f);

export const METRICS: MetricDef[] = [
  {
    id: 'runway',
    tech: 'Runway',
    short: 'Months of money left',
    value: `${monthsShort(BASE.runway)} mo`,
    plain: `If nothing changes, our money lasts until ${BASE.cashOutLabel}.`,
    status: BASE.runway >= 12 ? { tone: 'gain', word: 'Healthy' } : { tone: 'warn', word: 'Watch' },
    why: 'Above 12 months you can raise money on your own timeline. Below 9, investors can tell you need it.',
    todo: 'Start investor conversations about 9 months before the cash-out date.',
    math: [`Cash ${money(SNAP.cash)}; money in grows ${pct(SCENARIOS.base.revGrowth)}/mo, money out ${pct(SCENARIOS.base.spendGrowth)}/mo`, `Months until projected cash < $0 = ${months(BASE.runway)}`],
    spark: spark((p) => p.cash),
  },
  {
    id: 'cash',
    trace: 'cash',
    tech: 'Cash balance',
    short: 'Money in the bank',
    value: money(SNAP.cash, { compact: true }),
    plain: `We have ${money(SNAP.cash)} across our bank accounts.`,
    status: { tone: 'arc', word: 'Synced' },
    why: 'Everything else is a forecast. This is the one number that is simply true today.',
    todo: 'Keep at least 3 months of spending in an instantly-available account.',
    math: ['Sum of balances: operating (Mercury) + reserve (treasury)', `Opening Nov 2025 + all money in − all money out + $2M seed = ${money(SNAP.cash)}`],
    spark: spark((p) => p.cash),
  },
  {
    id: 'netBurn',
    trace: 'netBurn',
    tech: 'Net burn',
    short: 'What we lose each month',
    value: money(SNAP.netBurn, { compact: true }),
    plain: `In October we spent ${money(SNAP.netBurn, { compact: true })} more than we brought in.`,
    status: SNAP.netBurn > SNAP.netBurnPrev ? { tone: 'warn', word: 'Up this month' } : { tone: 'gain', word: 'Down this month' },
    why: 'This is how fast the bank balance shrinks. It’s normal to lose money at our stage; the question is whether it buys growth.',
    todo: 'Make sure each new dollar of spend is tied to growth you can point at.',
    math: [`Money out ${money(SNAP.spend)} − money in ${money(SNAP.revenue)} = ${money(SNAP.netBurn)}`],
    spark: spark((p) => p.netBurn),
  },
  {
    id: 'moneyIn',
    trace: 'revenue',
    tech: 'Revenue',
    short: 'Money coming in',
    value: money(SNAP.revenue, { compact: true }),
    plain: `Customers paid us ${money(SNAP.revenue)} in October, up ${pct(SNAP.revenue / SNAP.revenuePrev - 1)} on September.`,
    status: { tone: 'gain', word: 'Growing' },
    why: 'Revenue growth is what turns a startup from “default dead” into “default alive”.',
    todo: 'Watch the monthly growth rate more than the dollar amount.',
    math: [`Subscriptions ${money(SNAP.mrr)} + services ${money(SNAP.revenue - SNAP.mrr)} = ${money(SNAP.revenue)}`],
    spark: spark((p) => p.revenue),
  },
  {
    id: 'moneyOut',
    trace: 'spend',
    tech: 'Gross burn',
    short: 'Money going out',
    value: money(SNAP.spend, { compact: true }),
    plain: `We spent ${money(SNAP.spend)} in October; ${pct(SNAP.payroll / SNAP.spend, 0)} of it on the team.`,
    status: { tone: 'warn', word: `+${pct(SNAP.spend / SNAP.spendPrev - 1, 0)} vs Sep` },
    why: 'Total spending sets the speed limit on how long the money lasts.',
    todo: 'Review any line growing faster than revenue.',
    math: ['Salaries + contractors + hosting + software + marketing + office + other', `= ${money(SNAP.spend)}`],
    spark: spark((p) => p.spend),
  },
  {
    id: 'mrr',
    tech: 'MRR',
    short: 'Monthly subscription income',
    value: money(SNAP.mrr, { compact: true }),
    plain: `Customers are signed up to pay us ${money(SNAP.mrr)} every month.`,
    status: { tone: 'gain', word: `+${pct(SNAP.mrrGrowthMoM)} MoM` },
    why: 'Investors value subscription income far more than one-off sales: it repeats.',
    todo: 'Grow it by winning new customers and upgrading existing ones.',
    math: [`Sum of active subscriptions at 31 Oct = ${money(SNAP.mrr)}`, `ARR = MRR × 12 = ${money(SNAP.arr)}`],
    spark: spark((p) => p.mrr),
  },
  {
    id: 'growth',
    tech: 'MoM growth',
    short: 'How fast sales grow',
    value: `${pct(SNAP.revGrowth6)}/mo`,
    plain: `Money coming in has grown about ${pct(SNAP.revGrowth6)} every month for six months.`,
    status: { tone: 'gain', word: 'Steady' },
    why: `That compounds to ${pct(SNAP.annualGrowth, 0)} a year. Seed investors like to see 3x a year (~9.6%/mo) at our size.`,
    todo: 'Pick one lever (pricing, a channel, upgrades) and push it this quarter.',
    math: [`(Oct revenue ÷ Apr revenue)^(1/6) − 1 = ${pct(SNAP.revGrowth6, 2)}`],
    spark: spark((p) => p.revenue),
  },
  {
    id: 'margin',
    tech: 'Gross margin',
    short: 'What we keep per dollar',
    value: pct(SNAP.grossMargin, 0),
    plain: `Of every dollar a customer pays, we keep ${Math.round(SNAP.grossMargin * 100)} cents after servers, payment fees and support tools.`,
    status: SNAP.grossMargin >= 0.75 ? { tone: 'gain', word: 'Healthy' } : { tone: 'warn', word: 'Low' },
    why: 'Software companies are valued highly because this number is high. 75%+ is good.',
    todo: 'Nothing urgent. Keep server costs growing slower than revenue.',
    math: ['(Revenue − hosting − 2.9% payment fees − support tools) ÷ revenue', `= ${pct(SNAP.grossMargin, 1)}`],
  },
  {
    id: 'churn',
    tech: 'Logo churn',
    short: 'Customers who cancel',
    value: `${pct(SNAP.logoChurn)}/mo`,
    plain: `About ${pct(SNAP.logoChurn)} of customers cancel each month, roughly one every two months.`,
    status: SNAP.logoChurn < 0.02 ? { tone: 'gain', word: 'Low' } : { tone: 'warn', word: 'Watch' },
    why: 'Every cancelled customer has to be replaced before growth counts.',
    todo: 'Call every customer who cancels; the reason is usually fixable.',
    math: ['Average monthly cancellations ÷ average customers (last 6 months)', `= ${pct(SNAP.logoChurn, 2)}`],
  },
  {
    id: 'burnMultiple',
    tech: 'Burn multiple',
    short: 'Spend per $1 of new yearly revenue',
    value: `${SNAP.burnMultiple.toFixed(1)}x`,
    plain: `We lose $${SNAP.burnMultiple.toFixed(2)} for every new $1 of yearly revenue we add.`,
    status: SNAP.burnMultiple < 2 ? { tone: 'gain', word: 'Efficient' } : SNAP.burnMultiple < 3 ? { tone: 'warn', word: 'Watch' } : { tone: 'risk', word: 'Inefficient' },
    why: 'Investors use this to judge whether growth is efficient. Under 2x is good; over 3x is a red flag.',
    todo: 'Point new spend at things that directly grow revenue.',
    math: [`Net burn (Aug to Oct) ${money(SNAP.netBurn3)} ÷ new ARR (Aug to Oct) ${money(SNAP.netNewArr3)} = ${SNAP.burnMultiple.toFixed(2)}x`],
    investor: true,
  },
  {
    id: 'nrr',
    tech: 'Net revenue retention',
    short: 'Do customers spend more over time?',
    value: pct(SNAP.nrr, 0),
    plain: `Customers from a year ago now pay us ${pct(SNAP.nrr, 0)} of what they did then, upgrades beat cancellations.`,
    status: SNAP.nrr >= 1 ? { tone: 'gain', word: 'Above 100%' } : { tone: 'warn', word: 'Below 100%' },
    why: 'Above 100% means the business grows even if we never sign another customer.',
    todo: 'Build an upgrade path for the 12 customers on the starter plan.',
    math: ['MRR today from customers active 12 months ago ÷ their MRR then', `= $41,420 ÷ $38,000 = ${pct(SNAP.nrr, 1)}`],
    investor: true,
  },
  {
    id: 'cacPayback',
    tech: 'CAC payback',
    short: 'Months to earn back a new customer',
    value: months(SNAP.cacPayback),
    plain: `We spend about ${money(SNAP.cac)} to win a customer and earn it back in ${SNAP.cacPayback.toFixed(1)} months.`,
    status: SNAP.cacPayback < 12 ? { tone: 'gain', word: 'Fast' } : { tone: 'warn', word: 'Slow' },
    why: 'Under 12 months means marketing pays for itself quickly, a signal we could spend more on it.',
    todo: 'Note: this counts marketing only. Add sales salaries for the fully-loaded number.',
    math: [`CAC = marketing (3 mo) ÷ new customers (3 mo) = ${money(SNAP.cac)}`, `Payback = CAC ÷ (avg revenue per customer × gross margin) = ${SNAP.cacPayback.toFixed(1)} mo`],
    investor: true,
  },
  {
    id: 'ruleOf40',
    tech: 'Rule of 40',
    short: 'Growth + profit score',
    value: `${Math.round(SNAP.ruleOf40 * 100)}`,
    plain: `Yearly growth (${pct(SNAP.annualGrowth, 0)}) plus profit margin (${pct(SNAP.profitMargin, 0)}) adds up to ${Math.round(SNAP.ruleOf40 * 100)}.`,
    status: { tone: 'arc', word: 'Not meaningful yet' },
    why: 'Investors use this for later-stage companies. At seed, losses are expected; don’t optimise for it yet.',
    todo: 'Ignore for now; revisit past $3M ARR.',
    math: [`Annualised growth ${pct(SNAP.annualGrowth, 1)} + profit margin ${pct(SNAP.profitMargin, 1)} = ${(SNAP.ruleOf40 * 100).toFixed(0)}`],
    investor: true,
  },
  {
    id: 'arr',
    tech: 'ARR',
    short: 'Yearly subscription run-rate',
    value: money(SNAP.arr, { compact: true }),
    plain: `If nothing changed, subscriptions would bring in ${money(SNAP.arr)} over the next year.`,
    status: { tone: 'gain', word: `${SNAP.customers} customers` },
    why: 'The headline number investors ask for first.',
    todo: 'Next milestone: $1M ARR, about 4 months away at today’s growth.',
    math: [`MRR ${money(SNAP.mrr)} × 12 = ${money(SNAP.arr)}`],
    investor: true,
  },
];

export const metricById = (id: string) => METRICS.find((m) => m.id === id)!;
export const PINNABLE: MetricId[] = ['runway', 'cash', 'netBurn', 'moneyIn', 'moneyOut', 'mrr', 'growth', 'margin', 'churn', 'burnMultiple'];
