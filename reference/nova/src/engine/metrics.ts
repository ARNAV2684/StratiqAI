// The deterministic math engine (front-end stand-in for the foundational layer).
// Pure functions over src/data — no UI, no randomness.
import { COGS, HISTORY, NRR_COHORT, OCTOBER_PLAN, OPENING_CASH, type MonthRecord, type SpendCategory } from '@/data/company';

export const revenueOf = (r: MonthRecord) => r.mrr + r.services;
export const spendOf = (r: MonthRecord) => Object.values(r.spend).reduce((a, b) => a + b, 0);
export const netBurnOf = (r: MonthRecord) => spendOf(r) - revenueOf(r);

export interface MonthPoint {
  key: string;
  label: string;
  revenue: number;
  spend: number;
  netBurn: number;
  cash: number;
  mrr: number;
  record: MonthRecord;
}

export const SERIES: MonthPoint[] = (() => {
  let cash = OPENING_CASH;
  return HISTORY.map((r) => {
    cash += revenueOf(r) - spendOf(r) + r.financing;
    return { key: r.key, label: r.label, revenue: revenueOf(r), spend: spendOf(r), netBurn: netBurnOf(r), cash, mrr: r.mrr, record: r };
  });
})();

const last = <T,>(a: T[], n = 1) => a.slice(-n);
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const cagr = (from: number, to: number, periods: number) => Math.pow(to / from, 1 / periods) - 1;

const L = SERIES[SERIES.length - 1];
const P = SERIES[SERIES.length - 2];

const grossProfit = (r: MonthRecord) => {
  const rev = revenueOf(r);
  const cogs = r.spend.hosting * COGS.hostingShare + rev * COGS.paymentFeeRate + COGS.supportTools;
  return rev - cogs;
};

const trailing = (n: number) => last(SERIES, n);
const salesMarketing3 = trailing(3).reduce((a, p) => a + p.record.spend.marketing, 0);
const newCustomers3 = trailing(3).reduce((a, p) => a + p.record.newCustomers, 0);
const arpa = L.mrr / L.record.customers;
const grossMargin = grossProfit(L.record) / L.revenue;
const cac = salesMarketing3 / newCustomers3;

const netBurn3 = trailing(3).reduce((a, p) => a + p.netBurn, 0);
const netNewArr3 = (L.mrr - SERIES[SERIES.length - 4].mrr) * 12;
const revGrowth6 = cagr(SERIES[SERIES.length - 7].revenue, L.revenue, 6);
const spendGrowth6 = cagr(SERIES[SERIES.length - 7].spend, L.spend, 6);
const logoChurn6 = trailing(6).reduce((a, p) => a + p.record.churnedCustomers, 0) / 6 / avg(trailing(6).map((p) => p.record.customers));

export const SNAP = {
  asOfMonth: 'October 2026',
  cash: L.cash,
  revenue: L.revenue,
  revenuePrev: P.revenue,
  spend: L.spend,
  spendPrev: P.spend,
  netBurn: L.netBurn,
  netBurnPrev: P.netBurn,
  avgNetBurn3: netBurn3 / 3,
  simpleRunway: L.cash / (netBurn3 / 3),
  mrr: L.mrr,
  arr: L.mrr * 12,
  mrrGrowthMoM: L.mrr / P.mrr - 1,
  revGrowth6,
  spendGrowth6,
  grossMargin,
  customers: L.record.customers,
  arpa,
  logoChurn: logoChurn6,
  nrr: NRR_COHORT.currentMrr / NRR_COHORT.startMrr,
  burnMultiple: netBurn3 / netNewArr3,
  netNewArr3,
  netBurn3,
  ruleOf40: (Math.pow(1 + revGrowth6, 12) - 1) + -L.netBurn / L.revenue,
  annualGrowth: Math.pow(1 + revGrowth6, 12) - 1,
  profitMargin: -L.netBurn / L.revenue,
  cac,
  cacPayback: cac / (arpa * grossMargin),
  headcount: L.record.headcount,
  payroll: L.record.spend.payroll,
  payrollPerHead: L.record.spend.payroll / L.record.headcount,
  biggestCategory: (Object.entries(L.record.spend) as [SpendCategory, number][]).sort((a, b) => b[1] - a[1])[0],
} as const;

export const categoryDeltas = () =>
  (Object.keys(L.record.spend) as SpendCategory[])
    .map((c) => ({ category: c, now: L.record.spend[c], prev: P.record.spend[c], delta: L.record.spend[c] - P.record.spend[c] }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

/** October plan vs actual, founder-style. */
export const planVsActual = () => {
  const spendPlan = Object.values(OCTOBER_PLAN.spend).reduce((a, b) => a + b, 0);
  const lines = (Object.keys(L.record.spend) as SpendCategory[])
    .map((c) => ({ category: c, plan: OCTOBER_PLAN.spend[c], actual: L.record.spend[c], diff: L.record.spend[c] - OCTOBER_PLAN.spend[c] }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  return {
    spend: { plan: spendPlan, actual: L.spend, diff: L.spend - spendPlan },
    revenue: { plan: OCTOBER_PLAN.revenue, actual: L.revenue, diff: L.revenue - OCTOBER_PLAN.revenue },
    lines,
  };
};

export const LAST = L;
export const PREV = P;
