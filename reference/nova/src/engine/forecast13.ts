// 13-week cash forecast built bottom-up from subscriptions, invoices and scheduled bills.
import { PAYABLES, RECEIVABLES } from '@/data/company';
import { SNAP } from './metrics';

export interface Week {
  week: number;
  label: string;
  opening: number;
  moneyIn: number;
  moneyOut: number;
  closing: number;
  inItems: { name: string; amount: number }[];
  outItems: { name: string; amount: number }[];
}

const START = new Date(2026, 10, 16); // week 1 starts Mon 16 Nov 2026

const weekLabel = (w: number) => {
  const d = new Date(START);
  d.setDate(d.getDate() + (w - 1) * 7);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// Stripe card subscriptions collect continuously; invoiced customers are in RECEIVABLES.
const weeklySubscriptions = (w: number) => (SNAP.mrr * 0.78 * Math.pow(1.049, w / 4.33)) / 4.33;
// Recurring non-payroll costs paid through the month (hosting, tools, rent, contractors, marketing, other).
const weeklyRunningCosts = (SNAP.spend - SNAP.payroll) / 4.33;

export const FORECAST: Week[] = (() => {
  let cash = SNAP.cash - 41_000; // Nov 1–15 already spent (payroll run 1 net of collections)
  const weeks: Week[] = [];
  for (let w = 1; w <= 13; w++) {
    const inItems = [{ name: 'Card subscriptions (Stripe)', amount: weeklySubscriptions(w) }];
    for (const r of RECEIVABLES) if (r.expectedWeek === w) inItems.push({ name: `${r.customer} invoice (${Math.round(r.likelihood * 100)}% likely)`, amount: r.amount * r.likelihood });
    const outItems = [{ name: 'Tools, hosting, rent & other running costs', amount: weeklyRunningCosts }];
    for (const p of PAYABLES) if (p.week === w) outItems.push({ name: p.vendor, amount: p.amount });
    const moneyIn = inItems.reduce((a, b) => a + b.amount, 0);
    const moneyOut = outItems.reduce((a, b) => a + b.amount, 0);
    const opening = cash;
    cash = opening + moneyIn - moneyOut;
    weeks.push({ week: w, label: weekLabel(w), opening, moneyIn, moneyOut, closing: cash, inItems, outItems });
  }
  return weeks;
})();

export const TIGHTEST_WEEK = FORECAST.reduce((a, w) => (w.moneyIn - w.moneyOut < a.moneyIn - a.moneyOut ? w : a), FORECAST[0]);
export const EXPECTED_COLLECTIONS = RECEIVABLES.reduce((a, r) => a + r.amount * r.likelihood, 0);
export const OPEN_INVOICES = RECEIVABLES.reduce((a, r) => a + r.amount, 0);
