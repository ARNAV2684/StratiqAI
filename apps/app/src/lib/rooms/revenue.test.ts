// S9 chunk D · Revenue on the saved run (S9.3.2). Arnav's seams, 30 Nov 2026: "Every room matches the saved
// numbers", "No practice months on a real company" and "Revenue explains the Stripe gap". His choices: the range's
// last whole month plus this month so far, Compare adding the previous period's month; MRR growth "not saved yet".
// Expected values are the practice answer key's own figures, or literals written into the test run below.
import { practiceRun, type ResultRow, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import type { View } from '@/lib/shell/date-range';
import { revenueView } from './revenue';

const twelve: View = { range: '12m', compare: false };

describe('Revenue’s months', () => {
  it('shows the range’s last whole month and this month so far (data as of 19 Nov 2026)', () => {
    expect(revenueView(practiceRun, twelve).columns).toEqual([
      { period: '2026-10', label: 'October 2026', kind: 'month' },
      { period: '2026-11', label: 'November 2026 so far', kind: 'open' },
    ]);
  });

  it('with Compare on Last 6 months, puts April 2026 (the previous period’s last month) first', () => {
    expect(revenueView(practiceRun, { range: '6m', compare: true }).columns.map((c) => c.period)).toEqual([
      '2026-04',
      '2026-10',
      '2026-11',
    ]);
  });

  it('when the data is as of a month’s last day, there is no "so far" month', () => {
    const closed: SavedRun = {
      ...practiceRun,
      company: { ...practiceRun.company, data_as_of: '2026-11-30' },
    };
    expect(revenueView(closed, twelve).columns.map((c) => c.kind)).toEqual(['month']);
  });
});

describe('MRR compared with any month (Arnav, 8 Dec 2026)', () => {
  it('offers every saved month before the card’s own, newest first: last month leads', () => {
    const months = revenueView(practiceRun, twelve).mrrMonths;
    expect(months[0]).toMatchObject({
      figure: { metric: 'mrr', period: '2026-09', value: 2_080_000 },
      change: { cents: 0, bp: 0 },
    });
    // October 2025's saved MRR is $16,100: up $4,700, 29.19%.
    expect(months.find((m) => m.figure.period === '2025-10')).toMatchObject({
      figure: { value: 1_610_000 },
      change: { cents: 470_000, bp: 2_919 },
    });
    const periods = months.map((m) => m.figure.period);
    expect(periods).toEqual([...periods].sort().reverse());
    expect(periods).not.toContain('2026-10');
    expect(periods).not.toContain('2026-11');
    // Any saved month, whatever the top bar's range.
    expect(revenueView(practiceRun, { range: '3m', compare: false }).mrrMonths).toEqual(months);
  });

  it('leaves out a month with no saved MRR', () => {
    const run: SavedRun = {
      ...practiceRun,
      results: practiceRun.results.filter((r) => !(r.metric === 'mrr' && r.period === '2026-09')),
    };
    expect(revenueView(run, twelve).mrrMonths[0]?.figure.period).toBe('2026-08');
  });
});

describe('Revenue matches the saved numbers', () => {
  const v = revenueView(practiceRun, twelve);

  it('the headline figures are October’s saved MRR, ARR, active subscribers and top customer concentration', () => {
    expect(v.mrr.value).toBe(2_080_000);
    expect(v.arr.value).toBe(24_960_000);
    expect(v.topCustomerShare.value).toBe(1683);
    expect(v.activeCustomers).toMatchObject({ period: '2026-10', value: 12 });
  });

  it('with Compare, each plan carries its saved figure for the previous period’s month', () => {
    const c = revenueView(practiceRun, { range: '6m', compare: true });
    expect(c.plans.every((p) => p.previous?.period === '2026-04')).toBe(true);
  });

  // S9 follow-up (S10 E0; Arnav, 2 Dec 2026: "A tile beside MRR"): the saved mrr_growth, looked up.
  it('MRR growth is the saved figure for the range’s last whole month', () => {
    expect(v.growth.figure).toMatchObject({ metric: 'mrr_growth', period: '2026-10', unit: 'bp' });
    // The answer key: MRR $20,800 in September and October 2026, so no growth.
    expect(v.growth.figure.value).toBe(0);
    expect(v.growth.previous).toBeNull();
  });

  it('with Compare on, the earlier period’s saved growth is beside it', () => {
    const c = revenueView(practiceRun, { range: '12m', compare: true });
    // October 2025: MRR $14,300 → $16,100, 12.59% (the answer key's 1259 bp).
    expect(c.growth.previous).toEqual({
      kind: 'figure',
      figure: expect.objectContaining({ metric: 'mrr_growth', period: '2025-10', value: 1259 }),
    });
  });

  it('with Compare on and nothing saved for the earlier month: "No earlier figure saved", never "—"', () => {
    // All (24 months) compares with the 24 months before, which the practice books don't reach.
    const c = revenueView(practiceRun, { range: 'all', compare: true });
    expect(c.growth.previous).toEqual({ kind: 'none', note: 'No earlier figure saved' });
  });

  it('how MRR moved: each saved movement and churn rate, per column', () => {
    const row = (label: string) => v.movements.find((m) => m.label === label)?.values.map((f) => f.value);
    expect(row('Churned MRR')).toEqual([0, 360_000]);
    expect(row('Customer churn rate')).toEqual([0, 1667]);
    expect(row('MRR churn rate')).toEqual([0, 1731]);
  });

  it('plans, biggest first, from October’s saved MRR by plan', () => {
    expect(v.plans.map((p) => [p.label, p.figure.value])).toEqual([
      ['Growth', 900_000],
      ['Scale', 700_000],
      ['Starter', 360_000],
      ['Annual Growth', 120_000],
    ]);
  });

  it('customers, biggest first in October; one with no MRR this month so far shows as cancelled', () => {
    const cancelled = v.customers.filter((c) => c.cancelled).map((c) => c.label);
    expect(cancelled).toEqual(['Cobalt Security', 'Ion Analytics']);
    const values = v.customers.map((c) => c.values[0]?.value ?? 0);
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });
});

// The Stripe gap: our MRR today against Stripe-style MRR, with each saved reason (docs/engine/differences.md).
describe('Revenue explains the Stripe gap', () => {
  it('on the practice company the two agree, so there is nothing to explain', () => {
    expect(revenueView(practiceRun, twelve).stripe).toMatchObject({
      differs: false,
      ours: 1_720_000,
      stripe: 1_720_000,
    });
  });

  // rules.md §12: the gap = Stripe-style MRR − our MRR, positive when Stripe shows more; each part in the same
  // terms. The Northstar example from docs/engine/differences.md: Stripe shows $100 less than we do, from two
  // plan changes not yet on the subscriptions (Atlas −$600, Delta +$500).
  it('when they differ, shows both saved figures, the saved gap and each saved reason with its customer', () => {
    const row = (metric: string, value: number, label = ''): ResultRow => ({
      metric,
      period: 'as-of',
      scenario: '',
      value,
      unit: 'cents',
      sources: [],
      label,
    });
    const swap = new Set(['stripe_style_mrr', 'stripe_mrr_gap']);
    const northstar: SavedRun = {
      ...practiceRun,
      results: [
        ...practiceRun.results.filter((r) => !swap.has(r.metric)),
        row('stripe_style_mrr', 1_710_000),
        row('stripe_mrr_gap', -10_000),
        row('stripe_mrr_gap_price:sub_atlas', -60_000, 'Atlas Robotics'),
        row('stripe_mrr_gap_price:sub_delta', 50_000, 'Delta Commerce'),
      ],
    };
    const s = revenueView(northstar, twelve).stripe;
    expect(s).toMatchObject({ differs: true, ours: 1_720_000, stripe: 1_710_000, gap: -10_000 });
    expect(s.reasons).toEqual([
      {
        key: 'stripe_mrr_gap_price:sub_atlas',
        reason: 'The price differs from the invoice',
        customer: 'Atlas Robotics',
        cents: -60_000,
      },
      {
        key: 'stripe_mrr_gap_price:sub_delta',
        reason: 'The price differs from the invoice',
        customer: 'Delta Commerce',
        cents: 50_000,
      },
    ]);
  });
});

// "No practice months on a real company": a run five months later than the practice one shows its own months.
describe('a real company’s own months', () => {
  const shift = (p: string) => {
    if (!/^\d{4}-\d{2}$/.test(p)) return p;
    const [y, m] = p.split('-').map(Number) as [number, number];
    const i = y * 12 + (m - 1) + 5;
    return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
  };
  const later: SavedRun = {
    ...practiceRun,
    company: { ...practiceRun.company, data_as_of: '2027-04-19' },
    results: practiceRun.results.map((r) => ({ ...r, period: shift(r.period) })),
  };

  it('reads March 2027 and April 2027 so far, never the practice months', () => {
    expect(revenueView(later, twelve).columns.map((c) => c.label)).toEqual([
      'March 2027',
      'April 2027 so far',
    ]);
    expect(revenueView(later, twelve).mrr.value).toBe(2_080_000);
  });

  it('on All with Compare, the month before the run’s data has no saved figures', () => {
    const v = revenueView(later, { range: 'all', compare: true });
    expect(v.columns[0]).toMatchObject({ period: '2025-03', kind: 'month' });
    expect(v.movements.every((m) => m.values[0]?.value === null)).toBe(true);
    expect(v.compareNote).toBe('Nothing is saved for March 2025: your numbers start later.');
  });
});
