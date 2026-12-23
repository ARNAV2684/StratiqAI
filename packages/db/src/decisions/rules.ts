/**
 * S10.1.3, S10.6.4 · What a founder may change in a what-if, and nothing else (docs/engine/assumptions.md,
 * "What a founder may change"). The server checks every trial run and every save with these before the
 * engine or the database sees them. Anything outside the list is refused in plain words: no cash floor, no
 * "make this my Base", no change to Best, Worst, a past month or a number read from the books.
 *
 * The database checks again what can't be worked out (assumption_sets' own checks); the limits below are
 * tighter. The editor's limits (growth, caps, hires) are Arnav's decision: "Keep these limits
 * (Recommended)", 2 Dec 2026, when he directed the editor; so is the reason's length ("3 to 500
 * characters (Recommended)", 2 Dec 2026, with the save box).
 */
import type { CustomInputs } from '@stratiq/engine';
import type { StoredHireLine } from './index';

/**
 * The limits a what-if must keep. Growth, caps and hires decided by Arnav, 2 Dec 2026: "Keep these limits
 * (Recommended)"; the reason's length too, the same day: "3 to 500 characters (Recommended)".
 */
export const WHAT_IF_LIMITS = {
  /** Revenue and expense growth, a month: −50% to +50%. */
  growthPpm: { min: -500_000, max: 500_000 },
  /** Each of the two caps: 0% to 50%. */
  capPpm: { min: 0, max: 500_000 },
  /** At most this many hire lines. */
  hireLines: 5,
  people: { min: 1, max: 50 },
  /** Each person's monthly cost: $0 to $100,000. */
  monthlyCostCents: { min: 0, max: 10_000_000 },
  /** A save's reason, once trimmed. */
  reasonChars: { min: 3, max: 500 },
} as const;

/** One hire line as a founder enters it (the engine's `HireLine`). */
export interface WhatIfHire {
  people: number;
  monthlyCostCents: number;
  /** `YYYY-MM`. */
  startMonth: string;
}

/** A checked what-if. Null means the default: follow Base's rate, or the standard cap. */
export interface WhatIfChange {
  revenueGrowthPpm: number | null;
  costGrowthPpm: number | null;
  capFirstYearPpm: number | null;
  capSecondYearPpm: number | null;
  hires: WhatIfHire[];
}

export type Checked<K extends string, T> =
  ({ ok: true } & { [key in K]: T }) | { ok: false; problems: string[] };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const RATE_INPUTS = {
  revenueGrowthPpm: { name: 'Revenue growth', limit: WHAT_IF_LIMITS.growthPpm },
  costGrowthPpm: { name: 'Expense growth', limit: WHAT_IF_LIMITS.growthPpm },
  capFirstYearPpm: { name: 'The first-year cap', limit: WHAT_IF_LIMITS.capPpm },
  capSecondYearPpm: { name: 'The second-year cap', limit: WHAT_IF_LIMITS.capPpm },
} as const;
type RateInput = keyof typeof RATE_INPUTS;

/** Plain words for the things people may try to change that a what-if never can. */
const NEVER: Record<string, string> = {
  cashFloorCents: 'There is no cash floor in V1.',
  cashFloor: 'There is no cash floor in V1.',
  base: 'Base, Best and Worst come from your books and can’t be changed.',
  best: 'Base, Best and Worst come from your books and can’t be changed.',
  worst: 'Base, Best and Worst come from your books and can’t be changed.',
  saveToBase: 'A what-if can’t be made your Base in V1.',
  makeBase: 'A what-if can’t be made your Base in V1.',
};

const percent = (ppm: number) => `${ppm < 0 ? '−' : ppm > 0 ? '+' : ''}${Math.abs(ppm) / 10_000}%`;
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const wholeIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function rateProblem(key: RateInput, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const { name, limit } = RATE_INPUTS[key];
  if (wholeIn(value, limit.min, limit.max)) return null;
  const range = key.startsWith('cap')
    ? `${percent(limit.min).replace('+', '')} and ${percent(limit.max).replace('+', '')}`
    : `${percent(limit.min)} and ${percent(limit.max)}`;
  return `${name} must be between ${range} a month.`;
}

function hireProblems(hires: unknown): string[] {
  if (hires === undefined) return [];
  if (!Array.isArray(hires)) return ['Hires are a list of hire lines.'];
  if (hires.length > WHAT_IF_LIMITS.hireLines)
    return [`A what-if holds at most ${WHAT_IF_LIMITS.hireLines} hire lines.`];
  return hires.flatMap((h: unknown, i) => {
    const line = `Hire line ${i + 1}:`;
    if (!isObject(h)) return [`${line} only people, monthly cost and start month.`];
    if (Object.keys(h).some((k) => !['people', 'monthlyCostCents', 'startMonth'].includes(k)))
      return [`${line} only people, monthly cost and start month.`];
    const problems: string[] = [];
    if (!wholeIn(h.people, WHAT_IF_LIMITS.people.min, WHAT_IF_LIMITS.people.max))
      problems.push(`${line} ${WHAT_IF_LIMITS.people.min} to ${WHAT_IF_LIMITS.people.max} people.`);
    if (
      !wholeIn(h.monthlyCostCents, WHAT_IF_LIMITS.monthlyCostCents.min, WHAT_IF_LIMITS.monthlyCostCents.max)
    )
      problems.push(`${line} a monthly cost from $0 to $100,000 each.`);
    if (typeof h.startMonth !== 'string' || !MONTH.test(h.startMonth))
      problems.push(`${line} a start month like 2027-03.`);
    return problems;
  });
}

/**
 * Checks a what-if a screen sent, for a trial run or a save. Every problem is listed at once, in plain
 * words; a what-if that passes comes back with each left-out input as null (the default).
 */
export function checkWhatIf(input: unknown): Checked<'change', WhatIfChange> {
  if (!isObject(input)) return { ok: false, problems: ['A what-if is a set of inputs.'] };
  const problems: string[] = [];
  for (const key of Object.keys(RATE_INPUTS) as RateInput[]) {
    const problem = rateProblem(key, input[key]);
    if (problem) problems.push(problem);
  }
  problems.push(...hireProblems(input.hires));
  // Own keys only: `in` would also find names every object has (`constructor`, `__proto__`).
  const unknown = Object.keys(input).filter((key) => !Object.hasOwn(RATE_INPUTS, key) && key !== 'hires');
  const named = unknown.filter((key) => Object.hasOwn(NEVER, key)).map((key) => NEVER[key]!);
  const others = unknown.filter((key) => !Object.hasOwn(NEVER, key));
  problems.push(...named);
  // Never echo a flood back: at most 10 names, each cut to 40 characters.
  for (const key of others.slice(0, 10))
    problems.push(
      `“${key.length > 40 ? `${key.slice(0, 40)}…` : key}” isn’t something a what-if can change.`,
    );
  if (others.length > 10) problems.push(`And ${others.length - 10} more inputs a what-if can’t change.`);
  if (problems.length > 0) return { ok: false, problems: [...new Set(problems)] };
  // A minus zero becomes zero, so it never reaches a saved number.
  const rate = (key: RateInput) => {
    const value = (input[key] as number | null | undefined) ?? null;
    return value === null ? null : value + 0;
  };
  return {
    ok: true,
    change: {
      revenueGrowthPpm: rate('revenueGrowthPpm'),
      costGrowthPpm: rate('costGrowthPpm'),
      capFirstYearPpm: rate('capFirstYearPpm'),
      capSecondYearPpm: rate('capSecondYearPpm'),
      hires: ((input.hires as WhatIfHire[] | undefined) ?? []).map((h) => ({
        people: h.people,
        monthlyCostCents: h.monthlyCostCents,
        startMonth: h.startMonth,
      })),
    },
  };
}

/** The engine's Custom inputs for a checked what-if: a default input is left out, so the engine uses its own. */
export function toCustomInputs(change: WhatIfChange): CustomInputs {
  return {
    ...(change.revenueGrowthPpm === null ? {} : { revenueRatePpm: change.revenueGrowthPpm }),
    ...(change.costGrowthPpm === null ? {} : { costRatePpm: change.costGrowthPpm }),
    ...(change.capFirstYearPpm === null ? {} : { capFirstYearPpm: change.capFirstYearPpm }),
    ...(change.capSecondYearPpm === null ? {} : { capSecondYearPpm: change.capSecondYearPpm }),
    hires: change.hires.map((h) => ({ ...h })),
  };
}

/** A save's reason: required, 3 to 500 characters once trimmed (Arnav, 2 Dec 2026). */
export function checkReason(reason: unknown): Checked<'reason', string> {
  const { min, max } = WHAT_IF_LIMITS.reasonChars;
  const trimmed = typeof reason === 'string' ? reason.trim() : '';
  if (trimmed.length < min || trimmed.length > max)
    return { ok: false, problems: [`A reason of ${min} to ${max} characters is needed.`] };
  return { ok: true, reason: trimmed };
}

/** A founder's answer to "Is {account} a bank account?" (S13's `bank_account_to_confirm` item). */
export interface BankAccountConfirmation {
  accountId: string;
  answer: boolean;
}

export function checkBankAccountConfirmation(
  input: unknown,
): Checked<'confirmation', BankAccountConfirmation> {
  if (!isObject(input)) return { ok: false, problems: ['A confirmation names an account and an answer.'] };
  const problems: string[] = [];
  if (Object.keys(input).some((k) => k !== 'accountId' && k !== 'answer'))
    problems.push('A confirmation holds only the account and the answer.');
  if (typeof input.accountId !== 'string' || !/^qb:account:.+$/.test(input.accountId))
    problems.push('Only a QuickBooks account can be confirmed.');
  if (typeof input.answer !== 'boolean') problems.push('The answer is yes or no.');
  if (problems.length > 0) return { ok: false, problems };
  return {
    ok: true,
    confirmation: { accountId: input.accountId as string, answer: input.answer as boolean },
  };
}

/**
 * Who may save a what-if or confirm a bank account: the owner and admins (Arnav, 30 Nov 2026: "Owner and
 * admins"), and the Advisor (CFO), who ranks with an admin (Arnav, 23 Dec 2026: "Yes, CFO can save"; ADR-0107).
 * Everyone in the company may try a what-if. The database checks the same rule again on insert.
 */
export function mayDecide(role: string | null): boolean {
  return role === 'owner' || role === 'admin' || role === 'advisor';
}

/** A saved version's what-if, as `assumption_sets` stores it (an empty input = the default). */
export interface StoredWhatIf {
  revenue_growth_ppm: number | null;
  cost_growth_ppm: number | null;
  cap_first_year_ppm: number | null;
  cap_second_year_ppm: number | null;
  /** `[{ people, monthly_cost_cents, start_month }]`. */
  hires: unknown;
}

/** The engine's Custom inputs for a saved version; the database already checked its shape. */
export function storedToCustomInputs(stored: StoredWhatIf): CustomInputs {
  const hires = (Array.isArray(stored.hires) ? stored.hires : []) as StoredHireLine[];
  return toCustomInputs({
    revenueGrowthPpm: stored.revenue_growth_ppm,
    costGrowthPpm: stored.cost_growth_ppm,
    capFirstYearPpm: stored.cap_first_year_ppm,
    capSecondYearPpm: stored.cap_second_year_ppm,
    hires: hires.map((h) => ({
      people: h.people,
      monthlyCostCents: h.monthly_cost_cents,
      startMonth: h.start_month,
    })),
  });
}
