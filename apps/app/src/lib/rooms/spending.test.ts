// S9 chunk D · Spending on the saved run (S9.3.3). Arnav's seams, 30 Nov 2026: "Every room matches the saved
// numbers" and "No practice months on a real company". His choices: the P&L shows "The range's months", Compare
// adding the previous period's last month as one column; "Top 10 for the range's last month", Compare beside.
// Expected values are the practice answer key's own figures.
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { spendingView } from './spending';

describe('the profit and loss table', () => {
  it('on Last 3 months, has the three saved months August–October 2026', () => {
    expect(spendingView(practiceRun, { range: '3m', compare: false }).months).toEqual([
      '2026-08',
      '2026-09',
      '2026-10',
    ]);
  });

  it('with Compare, puts the previous period’s last month (July 2026) first, marked', () => {
    const v = spendingView(practiceRun, { range: '3m', compare: true });
    expect(v.months).toEqual(['2026-07', '2026-08', '2026-09', '2026-10']);
    expect(v.compareMonth).toBe('2026-07');
  });

  it('a month the run has nothing saved for stays in the table, empty, never dropped', () => {
    const gap = {
      ...practiceRun,
      results: practiceRun.results.filter((r) => !(r.period === '2026-09' && r.metric === 'expenses')),
    };
    const v = spendingView(gap, { range: '3m', compare: false });
    expect(v.months).toEqual(['2026-08', '2026-09', '2026-10']);
    expect(v.rows.find((r) => r.label === 'Expenses')?.values[1]).toBeNull();
  });

  it('each line is the run’s saved figure for each month, totals included (never summed on screen)', () => {
    const v = spendingView(practiceRun, { range: '3m', compare: false });
    const line = (label: string) => v.rows.find((r) => r.label === label)?.values;
    expect(line('Expenses')?.[2]).toBe(8_934_575);
    expect(line('Cost of goods sold')?.[2]).toBe(212_634);
  });
});

describe('top vendors', () => {
  it('lists October’s named vendors biggest first, at most 10, leaving out "no vendor"', () => {
    const v = spendingView(practiceRun, { range: '12m', compare: false });
    expect(v.vendors.slice(0, 3).map((x) => [x.label, x.figure.value])).toEqual([
      ['Northgate Contracting', 864_800],
      ['Adwell Ads', 501_974],
      ['Harlan Street Properties', 450_000],
    ]);
    expect(v.vendors.length).toBeLessThanOrEqual(10);
    expect(v.vendors.some((x) => x.label === 'no vendor')).toBe(false);
  });

  it('with Compare, puts each vendor’s saved figure for the previous period’s last month beside it', () => {
    const v = spendingView(practiceRun, { range: '6m', compare: true });
    const northgate = v.vendors.find((x) => x.label === 'Northgate Contracting');
    expect(northgate?.previous?.period).toBe('2026-04');
  });

  it('shows initials, never a logo (S9.6.8: "Initials only")', () => {
    const v = spendingView(practiceRun, { range: '12m', compare: false });
    expect(v.vendors[0]?.initials).toBe('NC');
    expect(v.vendors.find((x) => x.label === 'Pixel & Pine Design')?.initials).toBe('PP');
  });
});
