// S10 chunk E0 · Three figures the engine saves so screens never work them out (rule 6), hand-worked
// (Arnav's test point 2, 2 Dec 2026, "All three below"):
//   - the runway danger line: 3 × the 6-month average Net Cash Burn; none when not burning cash;
//   - MRR growth: each complete month against the one before, in bp; none after a month of zero MRR;
//   - lower confidence for each forecast month: month 13 on, or every month under 6 months of history.
import { describe, expect, it } from 'vitest';
import { computeCore, coreResultRows } from './index';
import { computeForecast, type ForecastHistoryMonth } from './forecast';
import { forecastLowerConfidence, mrrChange, mrrGrowth, runwayDangerCash } from './screen-figures';
import { loadFixtures } from './test/load-fixtures';

/** A plain month of history: $20,000 in, $50,000 out, nothing financed. */
const month = (m: string): ForecastHistoryMonth => ({
  month: m,
  income: 2_000_000,
  grossBurn: 5_000_000,
  cashRevenue: 2_000_000,
  cashBurn: 5_000_000,
  financingOutflows: 0,
});
const history = (from: number, count: number): ForecastHistoryMonth[] =>
  Array.from({ length: count }, (_, i) => month(`2026-${String(from + i).padStart(2, '0')}`));

describe('the runway danger line', () => {
  it('is 3 months of the average Net Cash Burn', () => {
    // The practice company's 6-month average is $75,215.71 (answer key), so the line is $225,647.13.
    expect(runwayDangerCash({ averageNetCashBurn: 7_521_571 })).toBe(22_564_713);
  });

  it('is there when cash has already run out: the burn still has an average', () => {
    // $0 in the bank, $50,000 out and $20,000 in a month: current runway is zero, the line is $90,000.
    const f = computeForecast({ asOf: '2026-07-01', availableCash: 0, history: history(1, 6) });
    expect(f.currentRunway.monthsX100).toBe(0);
    expect(runwayDangerCash(f.currentRunway)).toBe(9_000_000);
  });

  it.each([
    ['not burning cash (an average of zero)', { averageNetCashBurn: 0 }],
    ['not burning cash (more coming in)', { averageNetCashBurn: -40_000 }],
    ['no complete month yet', { averageNetCashBurn: null }],
  ])('has no line when %s', (_, runway) => {
    expect(runwayDangerCash(runway)).toBeNull();
  });
});

describe('MRR compared with any earlier month', () => {
  it.each([
    // $1,000 → $1,250 is +$250, +25%; $2,080,000 cents against the same is flat; $900 → $600 is −33.33%.
    ['up', 125_000, 100_000, { cents: 25_000, bp: 2_500 }],
    ['flat', 2_080_000, 2_080_000, { cents: 0, bp: 0 }],
    ['down', 60_000, 90_000, { cents: -30_000, bp: -3_333 }],
    ['no MRR back then: the dollars, no percentage', 60_000, 0, { cents: 60_000, bp: null }],
  ])('%s', (_, now, before, expected) => {
    expect(mrrChange(now, before)).toEqual(expected);
  });
});

describe('MRR growth', () => {
  const mrr = (totals: Record<string, number>) =>
    Object.fromEntries(Object.entries(totals).map(([m, total]) => [m, { total }]));

  it('is each complete month against the month before, in bp, from the second month', () => {
    // $900 → $1,800 is +100%; $1,800 → $2,700 is +50%; flat is 0; $2,700 → $1,800 is −33.33%.
    const complete = ['2025-01', '2025-02', '2025-03', '2025-04', '2025-05'];
    const totals = mrr({
      '2025-01': 90_000,
      '2025-02': 180_000,
      '2025-03': 270_000,
      '2025-04': 270_000,
      '2025-05': 180_000,
    });
    expect(mrrGrowth(complete, totals)).toEqual([
      { month: '2025-02', bp: 10_000 },
      { month: '2025-03', bp: 5_000 },
      { month: '2025-04', bp: 0 },
      { month: '2025-05', bp: -3_333 },
    ]);
  });

  it('rounds half away from zero', () => {
    // 1 cent on 8 cents is 12.5%: 1,250 bp exactly; 9 → 16,000 is 15,991 ÷ 9 = 1,776.777… → 17,767,778 bp;
    // 1 on 16,000 is 0.625 bp → 1; −1 on 16,000 → −1.
    const complete = ['2025-01', '2025-02', '2025-03', '2025-04'];
    expect(
      mrrGrowth(complete, mrr({ '2025-01': 8, '2025-02': 9, '2025-03': 16_000, '2025-04': 16_001 })),
    ).toEqual([
      { month: '2025-02', bp: 1_250 },
      { month: '2025-03', bp: 17_767_778 },
      { month: '2025-04', bp: 1 },
    ]);
    expect(mrrGrowth(['2025-01', '2025-02'], mrr({ '2025-01': 16_000, '2025-02': 15_999 }))).toEqual([
      { month: '2025-02', bp: -1 },
    ]);
  });

  it('rounds an exact half away from zero, both ways', () => {
    // 1 cent on 20,000 is 0.5 bp exactly: +1, and −1 going down.
    expect(mrrGrowth(['2025-01', '2025-02'], mrr({ '2025-01': 20_000, '2025-02': 20_001 }))).toEqual([
      { month: '2025-02', bp: 1 },
    ]);
    expect(mrrGrowth(['2025-01', '2025-02'], mrr({ '2025-01': 20_000, '2025-02': 19_999 }))).toEqual([
      { month: '2025-02', bp: -1 },
    ]);
  });

  it('has no figure after a month of zero MRR, and none for the first month', () => {
    const complete = ['2025-01', '2025-02', '2025-03'];
    expect(mrrGrowth(complete, mrr({ '2025-01': 0, '2025-02': 90_000, '2025-03': 0 }))).toEqual([
      { month: '2025-02', bp: null },
      { month: '2025-03', bp: -10_000 },
    ]);
    expect(mrrGrowth(['2025-01'], mrr({ '2025-01': 90_000 }))).toEqual([]);
  });

  it('never reads the month under way (complete months only, Arnav: "Complete months only")', () => {
    expect(
      mrrGrowth(['2025-01', '2025-02'], {
        ...mrr({ '2025-01': 100, '2025-02': 200 }),
        '2025-03': { total: 1 },
      }),
    ).toEqual([{ month: '2025-02', bp: 10_000 }]);
  });
});

describe('lower confidence for each forecast month', () => {
  it('months 1–12 are standard and 13–24 lower, with 6 months of history or more', () => {
    const f = computeForecast({ asOf: '2026-07-01', availableCash: 100_000_000, history: history(1, 6) });
    const flags = forecastLowerConfidence(f);
    expect(flags).toHaveLength(24);
    expect(flags[0]).toEqual({ month: '2026-07', lower: false });
    expect(flags[11]).toEqual({ month: '2027-06', lower: false });
    expect(flags[12]).toEqual({ month: '2027-07', lower: true });
    expect(flags.filter((f) => f.lower)).toHaveLength(12);
  });

  it('has no months under 6 months of history: there is no forecast (ADR-0101)', () => {
    const f = computeForecast({ asOf: '2026-06-01', availableCash: 100_000_000, history: history(1, 5) });
    expect(forecastLowerConfidence(f)).toEqual([]);
  });

  it('has no months when there is no forecast (no complete month yet)', () => {
    const f = computeForecast({ asOf: '2026-01-15', availableCash: 100_000_000, history: [] });
    expect(forecastLowerConfidence(f)).toEqual([]);
  });
});

describe('the three figures in a saved run (practice company)', () => {
  const inputs = loadFixtures('practice-company');
  const rows = coreResultRows(computeCore(inputs, { asOf: inputs.company.data_as_of }));
  const find = (metric: string, period: string) =>
    rows.find((r) => r.metric === metric && r.period === period && r.scenario === '');

  it('saves the danger line as of the run, in cents', () => {
    expect(find('runway_danger_cash', 'as-of')).toMatchObject({ value: 22_564_713, unit: 'cents' });
  });

  it('saves MRR growth for complete months only: from the 2nd month to the last complete one', () => {
    const growth = rows.filter((r) => r.metric === 'mrr_growth');
    expect(growth.map((r) => r.period)[0]).toBe('2024-12');
    expect(growth.map((r) => r.period).at(-1)).toBe('2026-10');
    expect(growth).toHaveLength(23);
    // $900 → $1,800 in December 2024 (answer key's MRR rows): +100%.
    expect(find('mrr_growth', '2024-12')).toMatchObject({ value: 10_000, unit: 'bp' });
    expect(find('mrr_growth', '2026-11')).toBeUndefined();
  });

  it('saves one confidence flag per forecast month, the same for every case', () => {
    const flags = rows.filter((r) => r.metric === 'forecast_lower_confidence');
    expect(flags).toHaveLength(24);
    expect(flags.every((r) => r.scenario === '' && r.unit === 'flag')).toBe(true);
    expect(find('forecast_lower_confidence', '2027-10')).toMatchObject({ value: 0 });
    expect(find('forecast_lower_confidence', '2027-11')).toMatchObject({ value: 1 });
  });
});
