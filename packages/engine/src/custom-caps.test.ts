// S10.2.1 · Custom's two caps (rules.md section 11, "Custom (trial run)"; S10 chunk C). Worked by hand on a
// made-up company (Arnav, 30 Nov 2026: "All four below", hand-worked examples for the caps).
import { describe, expect, it } from 'vitest';
import { computeCustomForecast as customOrNull, type CustomInputs, type ForecastInput } from './index';

/**
 * Six flat months to June 2026 (the least a forecast needs, ADR-0101): $1,000 in and $2,000 out a month
 * (every growth rate 0%), $30,000 cash.
 */
const flat: ForecastInput = {
  asOf: '2026-06-30',
  availableCash: 3_000_000,
  history: ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'].map((month) => ({
    month,
    income: 100_000,
    grossBurn: 200_000,
    cashRevenue: 100_000,
    cashBurn: 200_000,
    financingOutflows: 0,
  })),
};

const custom = (inputs: CustomInputs) => customOrNull(flat, inputs)!;

describe("Custom's two caps", () => {
  it('without caps of its own, Custom uses the standard 20% and 10%', () => {
    const c = custom({ revenueRatePpm: 300_000, hires: [] });
    expect(c.months[0]!.revenueRate).toEqual({ raw: 300_000, cap: 200_000, used: 200_000, capped: true });
    expect(c.months[12]!.revenueRate).toEqual({ raw: 300_000, cap: 100_000, used: 100_000, capped: true });
  });

  it("uses the founder's first-year and second-year caps instead", () => {
    const c = custom({
      revenueRatePpm: 300_000,
      capFirstYearPpm: 250_000,
      capSecondYearPpm: 50_000,
      hires: [],
    });
    // 30% a month asked for, capped at 25% in months 1–12 and 5% in months 13–24.
    expect(c.months.slice(0, 12).every((m) => m.revenueRate.used === 250_000 && m.revenueRate.capped)).toBe(
      true,
    );
    expect(c.months.slice(12).every((m) => m.revenueRate.used === 50_000 && m.revenueRate.capped)).toBe(true);
    // $1,000 grows 25% to $1,250 in July, then $1,562.50 in August.
    expect(c.months[0]!.cashRevenue).toBe(125_000);
    expect(c.months[1]!.cashRevenue).toBe(156_250);
    // Costs grow 0% (Base's rate), so the cap changes nothing there.
    expect(c.months[0]!.costRate).toEqual({ raw: 0, cap: 250_000, used: 0, capped: false });
  });

  it('a cap of 0% holds a rate flat, both ways', () => {
    const c = custom({ revenueRatePpm: 300_000, costRatePpm: -100_000, capFirstYearPpm: 0, hires: [] });
    expect(c.months[11]!.cashRevenue).toBe(100_000);
    expect(c.months[11]!.cashBurn).toBe(200_000);
    // Month 13 uses the standard 10%: $1,000 → $1,100 and $2,000 → $1,800.
    expect(c.months[12]!.cashRevenue).toBe(110_000);
    expect(c.months[12]!.cashBurn).toBe(180_000);
  });

  it('a 0% cap on a falling rate gives 0, never minus zero (review, 30 Nov)', () => {
    const c = custom({ costRatePpm: -100_000, capFirstYearPpm: 0, hires: [] });
    expect(Object.is(c.months[0]!.costRate.used, 0)).toBe(true);
  });

  it('only one cap given: the other stays standard', () => {
    const c = custom({ revenueRatePpm: 300_000, capSecondYearPpm: 300_000, hires: [] });
    expect(c.months[11]!.revenueRate.used).toBe(200_000);
    expect(c.months[12]!.revenueRate).toEqual({ raw: 300_000, cap: 300_000, used: 300_000, capped: false });
  });

  it("refuses a cap it can't work with", () => {
    expect(() => custom({ capFirstYearPpm: -1, hires: [] })).toThrow('A Custom cap is whole ppm, 0 or more');
    expect(() => custom({ capSecondYearPpm: 1.5, hires: [] })).toThrow(
      'A Custom cap is whole ppm, 0 or more',
    );
  });
});
