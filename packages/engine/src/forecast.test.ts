// S8.3 · Runway and the 24-month forecast on small made-up companies (rules.md sections 10 and 11).
// The practice company's figures are checked row by row in golden.test.ts; these tests show the
// edges Arnav named on 29 Nov: the caps switching at months 12 and 13, cash reaching exactly zero,
// out of cash already, the month already under way, and under 6 months of history.
import { describe, expect, it } from 'vitest';
import { computeCustomForecast, computeForecast, type ForecastHistoryMonth } from './index';
import { addMonths } from './months';

/** A run of complete months from `first`, every month with the same figures unless overridden. */
function history(
  first: string,
  count: number,
  figures: Partial<Omit<ForecastHistoryMonth, 'month'>> = {},
  overrides: Record<number, Partial<Omit<ForecastHistoryMonth, 'month'>>> = {},
): ForecastHistoryMonth[] {
  return Array.from({ length: count }, (_, i) => ({
    month: addMonths(first, i),
    income: 0,
    grossBurn: 0,
    cashRevenue: 0,
    cashBurn: 0,
    financingOutflows: 0,
    ...figures,
    ...overrides[i],
  }));
}

describe('current runway (S8.3.1, rules.md section 10)', () => {
  it('is cash ÷ the 6 latest months’ average Net Cash Burn, rounded down to two decimals', () => {
    // Net Cash Burn 100.00 a month, except the oldest month (left out: only the 6 latest count).
    const months = history(
      '2026-01',
      7,
      { cashBurn: 15_000, cashRevenue: 5_000 },
      { 0: { cashBurn: 900_000 } },
    );
    const run = computeForecast({ asOf: '2026-07-31', availableCash: 100_099, history: months });
    expect(run.currentRunway).toMatchObject({
      averageNetCashBurn: 10_000,
      monthsUsed: 6,
      status: 'runway',
      monthsX100: 1000, // 10.0099 months, rounded down
      lowerConfidence: false,
    });
  });

  it('is zero when cash is already zero or below', () => {
    const run = computeForecast({
      asOf: '2026-06-30',
      availableCash: -5_000,
      history: history('2026-01', 6, { cashBurn: 10_000 }),
    });
    expect(run.currentRunway).toMatchObject({ status: 'runway', monthsX100: 0 });
  });

  it('says "not burning cash" with no figure when the average is zero or below', () => {
    const run = computeForecast({
      asOf: '2026-06-30',
      availableCash: 50_000,
      history: history('2026-01', 6, { cashBurn: 10_000, cashRevenue: 12_000 }),
    });
    expect(run.currentRunway).toMatchObject({
      status: 'not_burning',
      averageNetCashBurn: -2_000,
      monthsX100: null,
    });
  });

  it('uses the months there are under 6, with a lower-confidence warning; none means unavailable', () => {
    const short = computeForecast({
      asOf: '2026-03-31',
      availableCash: 30_000,
      history: history('2026-01', 3, { cashBurn: 10_000 }),
    });
    expect(short.currentRunway).toMatchObject({ monthsUsed: 3, monthsX100: 300, lowerConfidence: true });

    const none = computeForecast({ asOf: '2026-01-15', availableCash: 30_000, history: [] });
    expect(none.currentRunway).toMatchObject({
      status: 'unavailable',
      averageNetCashBurn: null,
      monthsX100: null,
    });
  });
});

describe('growth rates and the three scenarios (S8.3.2, S8.3.5, rules.md section 11)', () => {
  // Income (dollars): 0, 100, 110, 121, 0, 50, 60, 67. Gross Burn: 200, then 220 from the 7th month.
  const incomes = [0, 10_000, 11_000, 12_100, 0, 5_000, 6_000, 6_700];
  const eight = history(
    '2026-01',
    8,
    { grossBurn: 20_000 },
    Object.fromEntries(incomes.map((income, i) => [i, { income, ...(i >= 6 ? { grossBurn: 22_000 } : {}) }])),
  );
  const run = computeForecast({ asOf: '2026-08-31', availableCash: 1_000_000, history: eight });

  it('averages the month-over-month changes in each window, skipping changes from zero or below', () => {
    // Changes: (from 0, skipped), +10%, +10%, −100%, (from 0, skipped), +20%, +11.6667%.
    expect(run.windows.revenue).toEqual({
      '3m': 158_334, // (200,000 + 116,667) ÷ 2 = 158,333.5, half away from zero
      '6m': -145_833, // (100,000 − 1,000,000 + 200,000 + 116,667) ÷ 4
      last12: -96_667, // under 13 months: every change, the same as the full history
      full: -96_667, // (100,000 + 100,000 − 1,000,000 + 200,000 + 116,667) ÷ 5
    });
    // Gross Burn rises 10% once, in the 7th month.
    expect(run.windows.cost).toEqual({ '3m': 50_000, '6m': 20_000, last12: 14_286, full: 14_286 });
  });

  // ADR-0111: Base uses the last 12 changes, or every change under 13 months. Polish item 15
  // (Spec section 8): Worst and Best take a single month's change from the 6 latest complete months.
  it('gives Base every change it has, and Worst and Best the lowest and highest single month in the last 6', () => {
    expect(run.status).toBe('ready');
    expect(run.scenarios!.base.rates).toEqual({
      revenue: {
        raw: -96_667,
        window: 'last12',
        month: null,
        bound: null,
        unavailable: false,
        overCap: false,
      },
      cost: { raw: 14_286, window: 'last12', month: null, bound: null, unavailable: false, overCap: false },
    });
    // The changes into March–August: +10%, +10%, −100%, (from 0, skipped), +20%, +11.6667%; Gross Burn
    // 0%, 0%, 0%, 0%, +10% (July), 0%. Exactly +20% is at the cap, not over it.
    expect(run.scenarios!.best.rates).toEqual({
      revenue: {
        raw: 200_000,
        window: '6m',
        month: '2026-07',
        bound: null,
        unavailable: false,
        overCap: false,
      },
      cost: { raw: 0, window: '6m', month: '2026-03', bound: null, unavailable: false, overCap: false },
    });
    expect(run.scenarios!.worst.rates).toEqual({
      revenue: {
        raw: -1_000_000,
        window: '6m',
        month: '2026-05',
        bound: null,
        unavailable: false,
        overCap: true,
      },
      cost: { raw: 100_000, window: '6m', month: '2026-07', bound: null, unavailable: false, overCap: false },
    });
  });

  it('flags an unavailable rate: it counts as 0%', () => {
    // Income steady, Gross Burn zero every month: no usable cost change in any window.
    const six = computeForecast({
      asOf: '2026-06-30',
      availableCash: 1_000_000,
      history: history('2026-01', 6, { income: 10_000 }),
    });
    expect(six.windows.cost).toEqual({ '3m': null, '6m': null, last12: null, full: null });
    expect(six.scenarios!.base.rates.cost).toEqual({
      raw: 0,
      window: null,
      month: null,
      bound: null,
      unavailable: true,
      overCap: false,
    });
    expect(six.scenarios!.worst.rates.cost).toMatchObject({ bound: 'range_unavailable', unavailable: true });
  });
});

describe('Base takes the last 12 changes (ADR-0111, rules.md section 11)', () => {
  /** Months that grow by each rate in turn (in %), from 1,000,000 cents. */
  const growing = (rates: number[]) => {
    const incomes = [1_000_000];
    for (const rate of rates) incomes.push(Math.round((incomes.at(-1)! * (100 + rate)) / 100));
    return history(
      '2024-01',
      incomes.length,
      {},
      Object.fromEntries(incomes.map((income, i) => [i, { income, grossBurn: income }])),
    );
  };
  const forecast = (months: ForecastHistoryMonth[]) =>
    computeForecast({ asOf: '2026-08-31', availableCash: 1_000_000, history: months });
  const times = (n: number, rate: number) => Array.from({ length: n }, () => rate);

  it('ignores fast early months: 11 at +50%, then 12 flat ones', () => {
    const run = forecast(growing([...times(11, 50), ...times(12, 0)]));
    expect(run.historyMonths).toBe(24);
    expect(run.scenarios!.base.rates.revenue).toMatchObject({ raw: 0, window: 'last12' });
    expect(run.scenarios!.base.rates.cost).toMatchObject({ raw: 0, window: 'last12' });
    expect(run.windows.revenue.full).toBeGreaterThan(200_000);
  });

  it('holds exactly 12 changes: the 13th from the end is out, the 12th is in', () => {
    const outside = forecast(growing([120, ...times(12, 0)]));
    expect(outside.scenarios!.base.rates.revenue.raw).toBe(0);
    const inside = forecast(growing([120, ...times(11, 0)])); // 13 months: 12 changes
    expect(inside.historyMonths).toBe(13);
    expect(inside.scenarios!.base.rates.revenue.raw).toBe(100_000); // 120% ÷ 12
    expect(inside.windows.revenue.last12).toBe(inside.windows.revenue.full);
  });

  it('a skipped change still counts as one of the 12: no older one replaces it', () => {
    // 14 months: +120% first, then a $0 month inside the window, so one of the last 12 changes has no rate.
    const months = growing([120, ...times(12, 0)]);
    months[6] = { ...months[6]!, income: 0 };
    // Into month 7: −100%. Out of it: skipped. The other ten: 0%. The +120% stays out.
    expect(forecast(months).scenarios!.base.rates.revenue.raw).toBe(-90_909); // −1,000,000 ÷ 11
  });

  it('saves how many changes Base has: 12, or one fewer than its months', () => {
    expect(forecast(growing(times(23, 1))).baseChanges).toBe(12);
    expect(forecast(growing(times(12, 1))).baseChanges).toBe(12);
    expect(forecast(growing(times(7, 1))).baseChanges).toBe(7);
    expect(forecast(growing(times(5, 1))).baseChanges).toBe(5);
    expect(forecast(growing(times(4, 1))).baseChanges).toBeNull(); // 5 months: no forecast
  });

  it('the what-if starts from the same rates', () => {
    const months = growing([...times(11, 50), ...times(12, 3)]);
    const input = { asOf: '2026-08-31', availableCash: 1_000_000, history: months };
    const custom = computeCustomForecast(input, { hires: [] })!;
    expect(custom.rates).toEqual(computeForecast(input).scenarios!.base.rates);
  });
});

describe('six complete months first (ADR-0101, Spec section 3)', () => {
  it('makes no forecast under 6 complete months, but current runway still shows with its warning', () => {
    const run = computeForecast({
      asOf: '2026-05-31',
      availableCash: 1_000_000,
      history: history('2026-01', 5, { cashBurn: 31_000, income: 10_000 }, { 4: { income: 20_000 } }),
    });
    expect(run).toMatchObject({
      status: 'insufficient_data',
      historyMonths: 5,
      start: null,
      scenarios: null,
    });
    expect(run.currentRunway).toMatchObject({ status: 'runway', monthsUsed: 5, lowerConfidence: true });
  });

  it('forecasts with exactly 6 complete months', () => {
    const run = computeForecast({
      asOf: '2026-06-30',
      availableCash: 1_000_000,
      history: history('2026-01', 6, { cashBurn: 31_000 }),
    });
    expect(run.status).toBe('ready');
    expect(run.scenarios!.base.months).toHaveLength(24);
  });

  it('counts a complete month with nothing in it', () => {
    const run = computeForecast({
      asOf: '2026-06-30',
      availableCash: 1_000_000,
      history: history('2026-01', 6, { income: 10_000, cashBurn: 31_000 }, { 2: { income: 0, cashBurn: 0 } }),
    });
    expect(run.status).toBe('ready');
  });

  it('gives no what-if line under 6 complete months', () => {
    const five = {
      asOf: '2026-05-31',
      availableCash: 1_000_000,
      history: history('2026-01', 5, { cashBurn: 1 }),
    };
    expect(computeCustomForecast(five, { hires: [] })).toBeNull();
  });
});

describe('the starting values (rules.md section 11, ADR-0101 D2)', () => {
  it('starts from the last complete month, and says how much of it is financing', () => {
    const run = computeForecast({
      asOf: '2026-06-30',
      availableCash: 1_000_000,
      history: history(
        '2026-01',
        6,
        { cashRevenue: 1_000, cashBurn: 10_000 },
        {
          4: { cashRevenue: 2_000, financingOutflows: 900 },
          5: { cashRevenue: 400_000, cashBurn: 900_000, financingOutflows: 500 },
        },
      ),
    });
    expect(run.start).toEqual({
      monthsUsed: 1,
      cashRevenue: 400_000,
      cashBurn: 900_000,
      financingPerMonth: 500,
    });
  });

  it('a zero last month moves the starting level, not the growth rates', () => {
    const figures = { income: 10_000, grossBurn: 20_000, cashRevenue: 5_000, cashBurn: 9_000 };
    const usual = history('2026-01', 6, figures, { 5: { income: 11_000 } });
    const lumpy = history('2026-01', 6, figures, { 5: { income: 11_000, cashRevenue: 0 } });
    const at = (months: ForecastHistoryMonth[]) =>
      computeForecast({ asOf: '2026-06-30', availableCash: 1_000_000, history: months });
    expect(at(lumpy).start).toMatchObject({ cashRevenue: 0 });
    expect(at(lumpy).scenarios!.base.rates).toEqual(at(usual).scenarios!.base.rates);
  });
});

describe('the 24-month roll-forward and the caps (S8.3.2, S8.3.3, rules.md section 11)', () => {
  // Income jumps 15% in the last month; Gross Burn falls 60%. Every window sees just that change.
  const run = computeForecast({
    asOf: '2026-06-30',
    availableCash: 10_000_000,
    history: history(
      '2026-01',
      6,
      { cashRevenue: 1_000, cashBurn: 100_000 },
      { 4: { income: 100_000, grossBurn: 100_000 }, 5: { income: 115_000, grossBurn: 40_000 } },
    ),
  });
  const base = run.scenarios!.base;

  it('projects 24 months from the month after the last complete one', () => {
    expect(base.months).toHaveLength(24);
    expect(base.months[0]).toMatchObject({ k: 1, month: '2026-07', cashRevenue: 1_150, cashBurn: 80_000 });
    expect(base.months[23]).toMatchObject({ k: 24, month: '2028-06', cashRevenue: 16_796, cashBurn: 1_940 });
  });

  it('holds growth within 20% a month for months 1–12 and 10% for months 13–24, both ways, and flags it', () => {
    expect(base.months[11]).toMatchObject({
      k: 12,
      cashRevenue: 5_351,
      cashBurn: 6_872,
      revenueRate: { raw: 150_000, cap: 200_000, used: 150_000, capped: false },
      costRate: { raw: -600_000, cap: 200_000, used: -200_000, capped: true },
    });
    expect(base.months[12]).toMatchObject({
      k: 13,
      cashRevenue: 5_886, // 5,351 × 1.10, rounded to the cent
      cashBurn: 6_185, // 6,872 × 0.90
      revenueRate: { raw: 150_000, cap: 100_000, used: 100_000, capped: true },
      costRate: { raw: -600_000, cap: 100_000, used: -100_000, capped: true },
    });
  });

  it('takes each month’s net burn from cash', () => {
    expect(base.months[0]).toMatchObject({ netBurn: 78_850, endingCash: 9_921_150 });
    expect(base.months[1]).toMatchObject({ netBurn: 64_000 - 1_323, endingCash: 9_921_150 - 62_677 });
  });
});

describe('the month already under way (rules.md section 11)', () => {
  const months = history('2026-01', 6, { cashBurn: 31_000 });

  it('projects only the days left in it, keeping the full-month figures', () => {
    const run = computeForecast({ asOf: '2026-07-10', availableCash: 1_000_000, history: months });
    expect(run.scenarios!.base.months[0]).toMatchObject({
      month: '2026-07',
      cashBurn: 31_000,
      netBurn: 31_000,
      endingCash: 979_000, // 21 of July's 31 days left: 31,000 × 21 ÷ 31
    });
    expect(run.scenarios!.base.months[1]).toMatchObject({ month: '2026-08', endingCash: 948_000 });
  });

  it('projects the whole month when the as-of date is the last day of the month before', () => {
    const run = computeForecast({ asOf: '2026-06-30', availableCash: 1_000_000, history: months });
    expect(run.scenarios!.base.months[0]).toMatchObject({ month: '2026-07', endingCash: 969_000 });
  });
});

describe('projected runway, the headline (S8.3.4, rules.md section 11, ADR-0053)', () => {
  const steady = history('2026-01', 6, { cashBurn: 31_000 });
  const base = (availableCash: number, months = steady) =>
    computeForecast({ asOf: '2026-06-30', availableCash, history: months }).scenarios!.base;

  it('is the first month cash reaches zero, and zero exactly counts', () => {
    expect(base(93_000)).toMatchObject({
      projectedRunway: { status: 'runs_out', month: '2026-09', monthsFromNow: 3 },
      lowestBalance: { cents: -651_000, month: '2028-06' },
    });
    expect(base(93_000).months[2]!.endingCash).toBe(0);
  });

  it('keeps the first month at or below zero even when cash recovers later', () => {
    // Cash Revenue 250.00 growing 20% a month against a flat Cash Burn of 310.00; cash starts at 0.01.
    const growing = history(
      '2026-01',
      6,
      { cashRevenue: 25_000, cashBurn: 31_000, grossBurn: 50_000 },
      { 4: { income: 100_000 }, 5: { income: 120_000 } },
    );
    expect(base(1, growing)).toMatchObject({
      projectedRunway: { status: 'runs_out', month: '2026-07', monthsFromNow: 1 },
      lowestBalance: { cents: -999, month: '2026-07' },
      cashFlowPositiveMonth: '2026-08',
    });
    expect(base(1, growing).months[1]!.endingCash).toBe(4_001);
  });

  it('says "out of cash now" when cash is already zero or below', () => {
    expect(base(0)).toMatchObject({
      projectedRunway: { status: 'out_of_cash_now', month: null, monthsFromNow: null },
      lowestBalance: { cents: -744_000, month: '2028-06' },
    });
  });

  it('says "more than 24 months" with the lowest balance and the first month it is reached', () => {
    expect(base(1_000, history('2026-01', 6))).toMatchObject({
      projectedRunway: { status: 'more_than_24_months', month: null, monthsFromNow: null },
      lowestBalance: { cents: 1_000, month: '2026-07' },
      cashFlowPositiveMonth: null,
    });
  });

  it('says cash-flow positive when cash lasts the forecast and net burn turns negative (Spec section 5)', () => {
    // The same growing company as above, with enough cash to get through its first month.
    const growing = history(
      '2026-01',
      6,
      { cashRevenue: 25_000, cashBurn: 31_000, grossBurn: 50_000 },
      { 4: { income: 100_000 }, 5: { income: 120_000 } },
    );
    expect(base(100_000, growing)).toMatchObject({
      projectedRunway: { status: 'cash_flow_positive', month: null, monthsFromNow: null },
      cashFlowPositiveMonth: '2026-08',
    });
  });
});

describe('the over-cap flag (rules.md section 11, Spec sections 3 and 8)', () => {
  it('flags a raw rate beyond 20% either way, per scenario and series', () => {
    // Gross Burn jumps 50% once in the last 6 months, then holds: Worst's cost is +50%; Base's is lower.
    const run = computeForecast({
      asOf: '2026-08-31',
      availableCash: 1_000_000,
      history: history('2026-01', 8, { income: 10_000, grossBurn: 20_000 }, { 7: { grossBurn: 30_000 } }),
    });
    expect(run.scenarios!.worst.rates.cost).toMatchObject({ raw: 500_000, overCap: true });
    expect(run.scenarios!.base.rates.cost).toMatchObject({ raw: 71_429, overCap: false });
    expect(run.scenarios!.best.rates.cost.overCap).toBe(false);
  });
});

describe('confidence labels (S8.3.6, rules.md section 11, L14)', () => {
  it('marks months 1–12 standard and 13–24 lower, and says what the forecast stands on', () => {
    const base = computeForecast({
      asOf: '2026-06-30',
      availableCash: 1_000_000,
      history: history('2026-01', 6, { cashBurn: 31_000, financingOutflows: 1_000 }),
    }).scenarios!.base;
    expect(base.months.map((m) => m.confidence)).toEqual([
      ...Array<string>(12).fill('standard'),
      ...Array<string>(12).fill('lower'),
    ]);
    expect(base.confidence).toEqual({
      historyMonths: 6,
      anyRateCapped: false,
      financingPerMonth: 1_000,
    });
  });
});

describe('the cases the practice company never reaches', () => {
  it('with exactly 6 months, Worst and Best choose among 5 changes, and a tie records the earlier month', () => {
    // Income grows 10% a month (the last change is 16,105 ÷ 14,641 = +9.9993%). With 6 months of
    // history the earliest month has no month before it, so there are five changes (Spec section 8).
    const incomes = [10_000, 11_000, 12_100, 13_310, 14_641, 16_105];
    const run = computeForecast({
      asOf: '2026-06-30',
      availableCash: 1_000_000,
      history: history('2026-01', 6, {}, Object.fromEntries(incomes.map((income, i) => [i, { income }]))),
    });
    expect(run.windows.revenue).toEqual({
      '3m': 99_997, // (100,000 + 99,993) ÷ 2 = 99,996.5
      '6m': 99_999, // (4 × 100,000 + 99,993) ÷ 5 = 99,998.6
      last12: 99_999,
      full: 99_999,
    });
    expect(run.scenarios!.base.rates.revenue).toMatchObject({ raw: 99_999, window: 'last12' });
    expect(run.scenarios!.best.rates.revenue).toMatchObject({ raw: 100_000, month: '2026-02' });
    expect(run.scenarios!.worst.rates.revenue).toMatchObject({ raw: 99_993, month: '2026-06' });
  });

  it('gives Base all its changes even when its 6 months give no rate, so it never passes Best or Worst', () => {
    // A pre-revenue startup: one $1,000 pilot fee in its first month, then no income for 7 months.
    // Spending stays at $500 a month. The 6-month window has no usable revenue change (every earlier
    // month is zero); the last 12 changes hold one: $1,000 → $0, −100%.
    const run = computeForecast({
      asOf: '2026-08-31',
      availableCash: 1_000_000,
      history: history('2026-01', 8, { grossBurn: 50_000, cashBurn: 50_000 }, { 0: { income: 100_000 } }),
    });
    expect(run.windows.revenue).toEqual({ '3m': null, '6m': null, last12: -1_000_000, full: -1_000_000 });
    expect(run.scenarios!.base.rates.revenue).toEqual({
      raw: -1_000_000,
      window: 'last12',
      month: null,
      bound: null,
      unavailable: false,
      overCap: true,
    });
    // The last 6 months hold no usable revenue change, so Worst and Best take Base's rate and say why.
    for (const name of ['best', 'worst'] as const)
      expect(run.scenarios![name].rates.revenue).toEqual({
        raw: -1_000_000,
        window: 'last12',
        month: null,
        bound: 'range_unavailable',
        unavailable: false,
        overCap: true,
      });
    expect(run.scenarios!.base.rates.cost).toEqual({
      raw: 0,
      window: 'last12',
      month: null,
      bound: null,
      unavailable: false,
      overCap: false,
    });
  });

  it('gives no forecast and no runway before the first month finishes, even with no cash (Arnav, 29 Nov)', () => {
    const run = computeForecast({ asOf: '2026-01-15', availableCash: -5_000, history: [] });
    expect(run).toMatchObject({
      status: 'insufficient_data',
      historyMonths: 0,
      start: null,
      scenarios: null,
      currentRunway: { status: 'unavailable', monthsX100: null },
    });
  });
});
