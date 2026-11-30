// S9 chunk C · Home's 24-month cash chart (S9.2.3). Arnav's seam, 30 Nov 2026: "Chart draws the right
// months": actual cash follows the range ("Yes, follow the range"); the Best–Worst band; months 13–24 lighter;
// the zero line. Expected values are the practice answer key's own figures.
import { practiceRun } from '@stratiq/mock-run';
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
    expect(c.paths.base.find((p) => p.month === '2027-11')?.cents).toBe(-3_895_189);
  });

  it('marks the 13th forecast month (November 2027) as where the lower-confidence months start', () => {
    expect(cashChart(practiceRun, { range: '12m', compare: false }).lowerFrom).toBe('2027-11');
  });
});
