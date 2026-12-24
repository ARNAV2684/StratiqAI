/**
 * What's wrong with each field of a what-if, in plain words (app review of 23 Dec 2026, item 09). The editor puts
 * the message under the field, and a what-if with any problem is never sent to be worked out. The limits are
 * Arnav's (2 Dec 2026: "Keep these limits"). The server checks them again (`checkWhatIf` in `@stratiq/db`), and a
 * test keeps the two the same.
 */
import type { WhatIfInput } from '@/app/(app)/lab/use-trial';

export const LIMITS = {
  growthPercent: { min: -50, max: 50, step: 0.1 },
  capPercent: { min: 0, max: 50, step: 1 },
  hireLines: 5,
  people: { min: 1, max: 50 },
  costDollars: { min: 0, max: 100_000, step: 500 },
} as const;

/** The message for each field that has a problem, by field: `hires.0.people`, `revenueGrowthPpm`. */
export type FieldProblems = Record<string, string>;

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const PPM_PER_PERCENT = 10_000;
const CENTS_PER_DOLLAR = 100;

/** A whole number inside the limit, which is given in bigger units (percents, dollars). */
const inside = (value: number, limit: { min: number; max: number }, unit = 1) =>
  Number.isInteger(value) && value >= limit.min * unit && value <= limit.max * unit;

export function fieldProblems(input: WhatIfInput): FieldProblems {
  const problems: FieldProblems = {};
  input.hires.forEach((hire, i) => {
    if (!inside(hire.people, LIMITS.people)) problems[`hires.${i}.people`] = 'Enter 1 to 50 people.';
    if (!inside(hire.monthlyCostCents, LIMITS.costDollars, CENTS_PER_DOLLAR))
      problems[`hires.${i}.monthlyCostCents`] = 'Enter $0 to $100,000 a month.';
    // Any real month will do: one that has passed counts from the forecast's first month (rules.md section 19;
    // Arnav, 30 Nov 2026: "Count it from next month"), so a version saved months ago still opens.
    if (!MONTH.test(hire.startMonth)) problems[`hires.${i}.startMonth`] = 'Pick a month in the forecast.';
  });
  for (const key of ['revenueGrowthPpm', 'costGrowthPpm'] as const) {
    const rate = input[key];
    if (rate !== null && !inside(rate, LIMITS.growthPercent, PPM_PER_PERCENT))
      problems[key] = 'Enter −50% to +50% a month.';
  }
  for (const key of ['capFirstYearPpm', 'capSecondYearPpm'] as const) {
    const cap = input[key];
    if (cap !== null && !inside(cap, LIMITS.capPercent, PPM_PER_PERCENT)) problems[key] = 'Enter 0% to 50%.';
  }
  return problems;
}
