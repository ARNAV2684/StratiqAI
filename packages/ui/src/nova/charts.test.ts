// S9 chunk C · the runway chart's rows (S9.2.3). Arnav's seam, 30 Nov 2026: "Chart draws the right months":
// the Best–Worst band and the lighter months 13–24. Small made-up paths, so every expected value is a literal.
import { describe, expect, it } from 'vitest';
import { runwayRows } from './charts';

const p = (month: string, cents: number) => ({ month, cents });
const history = [p('2026-09', 900), p('2026-10', 800)];
const paths = {
  base: [p('2026-11', 700), p('2026-12', 500), p('2027-01', -100)],
  best: [p('2026-11', 750), p('2026-12', 650), p('2027-01', 600)],
  worst: [p('2026-11', 650), p('2026-12', 300), p('2027-01', -400)],
};

describe('runwayRows', () => {
  const rows = runwayRows({ history, paths, lowerFrom: '2027-01' });

  it('has one row per history month, then one per forecast month', () => {
    expect(rows.map((r) => r.label)).toEqual(["Sep '26", "Oct '26", "Nov '26", "Dec '26", "Jan '27"]);
  });

  it('gives each forecast month a band from the saved Worst to the saved Best (never below zero)', () => {
    expect(rows.slice(2).map((r) => r.band)).toEqual([
      [650, 750],
      [300, 650],
      [0, 600],
    ]);
    expect(rows[0]?.band).toBeUndefined();
  });

  it('marks forecast months from the lower-confidence start on as lower', () => {
    expect(rows.map((r) => r.lower ?? false)).toEqual([false, false, false, false, true]);
  });

  it('without a lower-confidence start, marks none', () => {
    expect(runwayRows({ history, paths }).some((r) => r.lower)).toBe(false);
  });
});
