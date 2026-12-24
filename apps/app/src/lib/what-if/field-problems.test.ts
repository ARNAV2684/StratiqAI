// App review of 23 Dec 2026, item 09 · Every Decision Lab field is checked in the browser, in plain words, so a
// wrong entry never reaches the engine and never sits above an older answer.
import { WHAT_IF_LIMITS } from '@stratiq/db/decisions';
import { describe, expect, it } from 'vitest';
import { LIMITS, fieldProblems } from './field-problems';

const hire = { people: 2, monthlyCostCents: 1_500_000, startMonth: '2026-12' };
const base = {
  revenueGrowthPpm: null,
  costGrowthPpm: null,
  capFirstYearPpm: null,
  capSecondYearPpm: null,
  hires: [hire],
};
const withHire = (patch: Partial<typeof hire>) => fieldProblems({ ...base, hires: [{ ...hire, ...patch }] });

describe('fieldProblems', () => {
  it('has nothing to say about a good what-if, or one that follows Base', () => {
    expect(fieldProblems(base)).toEqual({});
    expect(fieldProblems({ ...base, hires: [] })).toEqual({});
  });

  it.each([0, 51, 500, 2.5, -1, Number.NaN])('%s people', (people) => {
    expect(withHire({ people })).toEqual({ 'hires.0.people': 'Enter 1 to 50 people.' });
  });

  it.each([-100, 10_000_100, Number.NaN])('a monthly cost of %s cents', (monthlyCostCents) => {
    expect(withHire({ monthlyCostCents })).toEqual({
      'hires.0.monthlyCostCents': 'Enter $0 to $100,000 a month.',
    });
  });

  it.each([
    { people: 1 },
    { people: 50 },
    { monthlyCostCents: 0 },
    { monthlyCostCents: 10_000_000 },
    { startMonth: '2026-11' },
    { startMonth: '2027-01' },
  ])('the edges are allowed: %o', (patch) => {
    expect(withHire(patch)).toEqual({});
  });

  it.each(['', '2026-13', 'March'])('a start month of "%s", which is no month', (startMonth) => {
    expect(withHire({ startMonth })).toEqual({ 'hires.0.startMonth': 'Pick a month in the forecast.' });
  });

  // rules.md section 19 (Arnav, 30 Nov 2026: "Count it from next month"): a version saved months ago still works.
  it.each(['2025-01', '2031-01'])('a start month of %s, outside the forecast, is allowed', (startMonth) => {
    expect(withHire({ startMonth })).toEqual({});
  });

  it.each(['revenueGrowthPpm', 'costGrowthPpm'] as const)('%s past 50% either way', (key) => {
    const words = { [key]: 'Enter −50% to +50% a month.' };
    expect(fieldProblems({ ...base, [key]: 600_000 })).toEqual(words);
    expect(fieldProblems({ ...base, [key]: -500_001 })).toEqual(words);
    expect(fieldProblems({ ...base, [key]: -500_000 })).toEqual({});
    expect(fieldProblems({ ...base, [key]: 500_000 })).toEqual({});
  });

  it.each(['capFirstYearPpm', 'capSecondYearPpm'] as const)('%s past 50%, or below zero', (key) => {
    const words = { [key]: 'Enter 0% to 50%.' };
    expect(fieldProblems({ ...base, [key]: 550_000 })).toEqual(words);
    expect(fieldProblems({ ...base, [key]: -10_000 })).toEqual(words);
    expect(fieldProblems({ ...base, [key]: 0 })).toEqual({});
  });

  it('names the line each problem is on, all at once', () => {
    const hires = [hire, { people: 500, monthlyCostCents: -1, startMonth: '2026-12' }];
    expect(Object.keys(fieldProblems({ ...base, hires }))).toEqual([
      'hires.1.people',
      'hires.1.monthlyCostCents',
    ]);
  });

  it('uses the same limits as the server', () => {
    const ppm = ({ min, max }: { min: number; max: number }) => ({ min: min * 10_000, max: max * 10_000 });
    const cents = ({ min, max }: { min: number; max: number }) => ({ min: min * 100, max: max * 100 });
    expect(ppm(LIMITS.growthPercent)).toEqual(WHAT_IF_LIMITS.growthPpm);
    expect(ppm(LIMITS.capPercent)).toEqual(WHAT_IF_LIMITS.capPpm);
    expect(cents(LIMITS.costDollars)).toEqual(WHAT_IF_LIMITS.monthlyCostCents);
    expect(LIMITS.people).toEqual(WHAT_IF_LIMITS.people);
    expect(LIMITS.hireLines).toBe(WHAT_IF_LIMITS.hireLines);
  });
});
