// S9 chunk C · Home's 24-month cash chart (S9.2.3). Arnav's seam, 30 Nov 2026: "Chart draws the right
// months": actual cash follows the range ("Yes, follow the range"); the Best–Worst band; months 13–24 lighter;
// the zero line. Expected values are the practice answer key's own figures.
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { cashChart } from './cash-chart';

describe('the cash chart on Home', () => {
  it('on Last 6 months, draws the six saved month-end cash figures May–October 2026', () => {
    const c = cashChart(practiceRun, { range: '6m', compare: false });
    expect(c.history.map((p) => p.month)).toEqual([
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
    ]);
    expect(c.history[0]?.cents).toBe(116_148_487);
    expect(c.history[5]?.cents).toBe(79_340_259);
  });

  it('on All, draws the 24 saved months from November 2024', () => {
    const c = cashChart(practiceRun, { range: 'all', compare: false });
    expect(c.history).toHaveLength(24);
    expect(c.history[0]?.month).toBe('2024-11');
  });

  it('always draws the 24 forecast months for Base, Best and Worst, from the saved ending cash', () => {
    const c = cashChart(practiceRun, { range: '3m', compare: false });
    for (const k of ['base', 'best', 'worst'] as const) {
      expect(c.paths[k], k).toHaveLength(24);
      expect(c.paths[k][0]?.month, k).toBe('2026-11');
      expect(c.paths[k][23]?.month, k).toBe('2028-10');
    }
    // answer key: forecast_ending_cash 2027-11 base.
    expect(c.paths.base.find((p) => p.month === '2027-11')?.cents).toBe(-11_940_925);
  });

  it('with 24 months of history, lower confidence starts at the 13th forecast month (November 2027)', () => {
    const c = cashChart(practiceRun, { range: '12m', compare: false });
    expect(c.lowerFrom).toBe('2027-11');
    expect(c.lowerNote).toBe('Lower confidence (months 13–24)');
  });

  // rules.md §11 and §20: "every month lower under 6 months of history"; the run saves `history_months`.
  it('with under 6 months of history, every forecast month is lower confidence', () => {
    // As the engine saves it: history_months 4, and every forecast month flagged lower (S10 E0).
    const short: SavedRun = {
      ...practiceRun,
      results: practiceRun.results.map((r) =>
        r.metric === 'history_months'
          ? { ...r, value: 4 }
          : r.metric === 'forecast_lower_confidence'
            ? { ...r, value: 1 }
            : r,
      ),
    };
    const c = cashChart(short, { range: '12m', compare: false });
    expect(c.lowerFrom).toBe('2026-11');
    expect(c.lowerNote).toBe('Lower confidence (under 6 months of history)');
  });

  // S9 follow-up (S10 E0): the chart reads the saved flag rather than its own copy of the rule.
  it('lower confidence starts where the saved flag says', () => {
    const flagged: SavedRun = {
      ...practiceRun,
      results: practiceRun.results.map((r) =>
        r.metric === 'forecast_lower_confidence' ? { ...r, value: r.period >= '2027-05' ? 1 : 0 } : r,
      ),
    };
    expect(cashChart(flagged, { range: '12m', compare: false }).lowerFrom).toBe('2027-05');
  });

  it('a run saved before the flag existed falls back to the same rule', () => {
    const older: SavedRun = {
      ...practiceRun,
      results: practiceRun.results.filter((r) => r.metric !== 'forecast_lower_confidence'),
    };
    expect(cashChart(older, { range: '12m', compare: false }).lowerFrom).toBe('2027-11');
  });

  it('leaves out a month whose saved cash is missing, never drawing it as zero', () => {
    const gap: SavedRun = {
      ...practiceRun,
      results: practiceRun.results.map((r) =>
        r.metric === 'cash_month_end' && r.period === '2026-08'
          ? { ...r, value: null, unit: 'unavailable' as const }
          : r,
      ),
    };
    const months = cashChart(gap, { range: '6m', compare: false }).history.map((p) => p.month);
    expect(months).not.toContain('2026-08');
    expect(months).toHaveLength(5);
  });
});
