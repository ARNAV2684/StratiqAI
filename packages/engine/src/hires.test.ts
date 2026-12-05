// S8.8.7 · The hire input for Custom (L19; rules.md section 19). Golden tests on a made-up company worked
// by hand: one hire, two hires, a start month in the past, a start beyond 24 months (Arnav, 30 Nov 2026:
// "Count it from next month").
import { describe, expect, it } from 'vitest';
import {
  computeCustomForecast as customOrNull,
  computeForecast,
  type CustomInputs,
  type ForecastInput,
} from './index';

/**
 * Six flat months to June 2026 (the least a forecast needs, ADR-0101): $1,000 in and $2,000 out each month,
 * so every growth rate is 0% and Base burns $1,000 a month from $30,000. As of 30 June, the forecast starts
 * in July 2026.
 */
const flat = (asOf = '2026-06-30'): ForecastInput => ({
  asOf,
  availableCash: 3_000_000,
  history: ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'].map((month) => ({
    month,
    income: 100_000,
    grossBurn: 200_000,
    cashRevenue: 100_000,
    cashBurn: 200_000,
    financingOutflows: 0,
  })),
});

/** Custom, which always has a forecast here (six complete months). */
const computeCustomForecast = (input: ForecastInput, custom: CustomInputs) => customOrNull(input, custom)!;

const ending = (months: { endingCash: number }[]) => months.map((m) => m.endingCash);

describe('hires in Custom (S8.8.7)', () => {
  it('with no hire, Custom on Base rates is Base', () => {
    const base = computeForecast(flat()).scenarios!.base;
    const custom = computeCustomForecast(flat(), { hires: [] });
    expect(ending(custom.months)).toEqual(ending(base.months));
    // $30,000 − $1,000 a month never reaches zero in 24 months; the lowest is $6,000 in month 24.
    expect(custom.projectedRunway).toEqual({
      status: 'more_than_24_months',
      month: null,
      monthsFromNow: null,
    });
    expect(custom.lowestBalance).toEqual({ cents: 600_000, month: '2028-06' });
  });

  it('one hire: its cost is added from its start month on', () => {
    // 1 person at $2,000 from October (month 4). Cash: $27,000 after September, then −$3,000 a month:
    // zero after 9 more months, June 2027 (month 12).
    const custom = computeCustomForecast(flat(), {
      hires: [{ people: 1, monthlyCostCents: 200_000, startMonth: '2026-10' }],
    });
    expect(custom.months.slice(0, 5).map((m) => [m.month, m.hireCost, m.netBurn, m.endingCash])).toEqual([
      ['2026-07', 0, 100_000, 2_900_000],
      ['2026-08', 0, 100_000, 2_800_000],
      ['2026-09', 0, 100_000, 2_700_000],
      ['2026-10', 200_000, 300_000, 2_400_000],
      ['2026-11', 200_000, 300_000, 2_100_000],
    ]);
    expect(custom.projectedRunway).toEqual({ status: 'runs_out', month: '2027-06', monthsFromNow: 12 });
    expect(custom.hires).toEqual([
      {
        people: 1,
        monthlyCostCents: 200_000,
        startMonth: '2026-10',
        startsBeforeForecast: false,
        startsAfterForecast: false,
      },
    ]);
  });

  it('two hire lines add up from their own start months', () => {
    // 2 people at $1,500 from August (month 2) and 1 at $4,000 from January 2027 (month 7). July: −$1,000
    // to $29,000; August–December: −$4,000 a month to $9,000; January: −$8,000 to $1,000; February:
    // −$8,000 to −$7,000. It runs out in February 2027, month 8.
    const custom = computeCustomForecast(flat(), {
      hires: [
        { people: 2, monthlyCostCents: 150_000, startMonth: '2026-08' },
        { people: 1, monthlyCostCents: 400_000, startMonth: '2027-01' },
      ],
    });
    expect(ending(custom.months).slice(0, 8)).toEqual([
      2_900_000, 2_500_000, 2_100_000, 1_700_000, 1_300_000, 900_000, 100_000, -700_000,
    ]);
    expect(custom.months[6]!.hireCost).toBe(700_000);
    expect(custom.projectedRunway).toEqual({ status: 'runs_out', month: '2027-02', monthsFromNow: 8 });
  });

  it('a start month in the past counts from the first forecast month, and is marked', () => {
    // 1 person at $1,000 from March 2026: −$2,000 a month from July, zero after 15 months: September 2027.
    const custom = computeCustomForecast(flat(), {
      hires: [{ people: 1, monthlyCostCents: 100_000, startMonth: '2026-03' }],
    });
    expect(custom.months[0]).toMatchObject({ hireCost: 100_000, endingCash: 2_800_000 });
    expect(custom.projectedRunway).toEqual({ status: 'runs_out', month: '2027-09', monthsFromNow: 15 });
    expect(custom.hires[0]).toMatchObject({ startsBeforeForecast: true, startsAfterForecast: false });
  });

  it('a start beyond the 24 months changes nothing, and is marked', () => {
    const base = computeForecast(flat()).scenarios!.base;
    const custom = computeCustomForecast(flat(), {
      hires: [{ people: 3, monthlyCostCents: 900_000, startMonth: '2028-07' }],
    });
    expect(ending(custom.months)).toEqual(ending(base.months));
    expect(custom.hires[0]).toMatchObject({ startsBeforeForecast: false, startsAfterForecast: true });
  });

  it('growth rates and caps never scale the hire cost', () => {
    // Costs grow 10% a month; the hire stays $2,000. Month 2: O = $2,000 × 1.1 × 1.1 = $2,420, and the
    // net burn $2,420 + $2,000 − $1,000 = $3,420.
    const custom = computeCustomForecast(flat(), {
      costRatePpm: 100_000,
      hires: [{ people: 1, monthlyCostCents: 200_000, startMonth: '2026-07' }],
    });
    expect(custom.months.slice(0, 2).map((m) => [m.cashBurn, m.hireCost, m.netBurn])).toEqual([
      [220_000, 200_000, 320_000],
      [242_000, 200_000, 342_000],
    ]);
  });

  it('in the month under way, the hire cost is cut to the days left with the rest of the burn', () => {
    // As of 15 July: 16 of July's 31 days left. Net burn $1,000 + $2,000 hire = $3,000 → $3,000 × 16 ÷ 31
    // = $1,548.387…, $1,548.39.
    const custom = computeCustomForecast(flat('2026-07-15'), {
      hires: [{ people: 1, monthlyCostCents: 200_000, startMonth: '2026-07' }],
    });
    expect(custom.months[0]).toMatchObject({ month: '2026-07', netBurn: 300_000, cashOut: 154_839 });
  });

  it('never changes Base, Best or Worst', () => {
    const before = computeForecast(flat());
    computeCustomForecast(flat(), {
      hires: [{ people: 5, monthlyCostCents: 1_000_000, startMonth: '2026-07' }],
    });
    expect(computeForecast(flat())).toEqual(before);
  });

  it('has no Custom forecast without a complete month', () => {
    expect(customOrNull({ ...flat(), history: [] }, { hires: [] })).toBeNull();
  });

  it('refuses a hire line that is not whole people and whole cents', () => {
    const hire = { people: 1, monthlyCostCents: 100_000, startMonth: '2026-07' };
    expect(() => computeCustomForecast(flat(), { hires: [{ ...hire, people: 0 }] })).toThrow(/people/);
    expect(() => computeCustomForecast(flat(), { hires: [{ ...hire, people: 1.5 }] })).toThrow(/people/);
    expect(() => computeCustomForecast(flat(), { hires: [{ ...hire, monthlyCostCents: -1 }] })).toThrow(
      /cost/,
    );
    expect(() => computeCustomForecast(flat(), { hires: [{ ...hire, startMonth: '2026-13' }] })).toThrow(
      /start month/,
    );
  });
});
