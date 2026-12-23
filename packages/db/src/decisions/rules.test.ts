// S10.1.3, S10.6.4 · What a founder may change in a what-if, and nothing else (S10 chunk C; Arnav, 30 Nov
// 2026: "All four below": only the allowed changes pass, and anything else is refused in plain words).
// The limits are the design's proposals (docs/engine/assumptions.md) until Arnav settles them in Wave 3.
import { describe, expect, it } from 'vitest';
import {
  checkBankAccountConfirmation,
  checkReason,
  checkWhatIf,
  mayDecide,
  toCustomInputs,
  WHAT_IF_LIMITS,
} from './rules';

describe('the what-if a founder may try or save', () => {
  it('accepts growth, caps and hires inside the limits; what was left out follows Base and the standard caps', () => {
    expect(
      checkWhatIf({
        revenueGrowthPpm: 80_000,
        capFirstYearPpm: 150_000,
        hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
      }),
    ).toEqual({
      ok: true,
      change: {
        revenueGrowthPpm: 80_000,
        costGrowthPpm: null,
        capFirstYearPpm: 150_000,
        capSecondYearPpm: null,
        hires: [{ people: 2, monthlyCostCents: 1_200_000, startMonth: '2027-03' }],
      },
    });
  });

  it('accepts the edges of each limit: −50% and +50% growth, 0% and 50% caps, 5 lines of 50 people at $100,000', () => {
    const hire = { people: 50, monthlyCostCents: 10_000_000, startMonth: '2026-01' };
    expect(
      checkWhatIf({
        revenueGrowthPpm: -500_000,
        costGrowthPpm: 500_000,
        capFirstYearPpm: 0,
        capSecondYearPpm: 500_000,
        hires: [hire, hire, hire, hire, hire],
      }).ok,
    ).toBe(true);
    expect(checkWhatIf({ hires: [{ people: 1, monthlyCostCents: 0, startMonth: '2030-12' }] }).ok).toBe(true);
  });

  it('accepts "follow Base" and "standard cap" said outright, and an empty what-if', () => {
    expect(checkWhatIf({ revenueGrowthPpm: null, capSecondYearPpm: null })).toEqual({
      ok: true,
      change: {
        revenueGrowthPpm: null,
        costGrowthPpm: null,
        capFirstYearPpm: null,
        capSecondYearPpm: null,
        hires: [],
      },
    });
    expect(checkWhatIf({}).ok).toBe(true);
  });

  it('refuses growth outside −50% to +50% a month, or not in whole ppm', () => {
    expect(checkWhatIf({ revenueGrowthPpm: 5_000_000 })).toEqual({
      ok: false,
      problems: ['Revenue growth must be between −50% and +50% a month.'],
    });
    expect(checkWhatIf({ costGrowthPpm: -500_001 })).toEqual({
      ok: false,
      problems: ['Expense growth must be between −50% and +50% a month.'],
    });
    expect(checkWhatIf({ revenueGrowthPpm: 80_000.5 }).ok).toBe(false);
    expect(checkWhatIf({ revenueGrowthPpm: '8%' }).ok).toBe(false);
  });

  it('refuses a cap below 0% or above 50%', () => {
    expect(checkWhatIf({ capFirstYearPpm: -1 })).toEqual({
      ok: false,
      problems: ['The first-year cap must be between 0% and 50% a month.'],
    });
    expect(checkWhatIf({ capSecondYearPpm: 500_001 })).toEqual({
      ok: false,
      problems: ['The second-year cap must be between 0% and 50% a month.'],
    });
  });

  it('refuses hires outside the limits, saying which line is wrong', () => {
    const ok = { people: 1, monthlyCostCents: 500_000, startMonth: '2027-01' };
    expect(checkWhatIf({ hires: [ok, ok, ok, ok, ok, ok] })).toEqual({
      ok: false,
      problems: ['A what-if holds at most 5 hire lines.'],
    });
    expect(checkWhatIf({ hires: [ok, { ...ok, people: 0 }] })).toEqual({
      ok: false,
      problems: ['Hire line 2: 1 to 50 people.'],
    });
    expect(checkWhatIf({ hires: [{ ...ok, monthlyCostCents: 10_000_001 }] })).toEqual({
      ok: false,
      problems: ['Hire line 1: a monthly cost from $0 to $100,000 each.'],
    });
    expect(checkWhatIf({ hires: [{ ...ok, startMonth: 'March' }] })).toEqual({
      ok: false,
      problems: ['Hire line 1: a start month like 2027-03.'],
    });
    expect(checkWhatIf({ hires: [{ ...ok, role: 'engineer' }] })).toEqual({
      ok: false,
      problems: ['Hire line 1: only people, monthly cost and start month.'],
    });
  });

  it('refuses anything that is not a what-if input, in plain words', () => {
    expect(checkWhatIf({ cashFloorCents: 1_000_000 })).toEqual({
      ok: false,
      problems: ['There is no cash floor in V1.'],
    });
    expect(checkWhatIf({ base: { revenueGrowthPpm: 1 } })).toEqual({
      ok: false,
      problems: ['Base, Best and Worst come from your books and can’t be changed.'],
    });
    expect(checkWhatIf({ saveToBase: true })).toEqual({
      ok: false,
      problems: ['A what-if can’t be made your Base in V1.'],
    });
    expect(checkWhatIf({ availableCash: 1 })).toEqual({
      ok: false,
      problems: ['“availableCash” isn’t something a what-if can change.'],
    });
    expect(checkWhatIf(null)).toEqual({ ok: false, problems: ['A what-if is a set of inputs.'] });
    expect(checkWhatIf([1])).toEqual({ ok: false, problems: ['A what-if is a set of inputs.'] });
  });

  it('refuses names built into every object too, like __proto__ or constructor (review, 30 Nov)', () => {
    expect(checkWhatIf(JSON.parse('{"__proto__":{"revenueGrowthPpm":1}}')).ok).toBe(false);
    expect(checkWhatIf({ constructor: 'x' }).ok).toBe(false);
    expect(checkWhatIf({ toString: 5, hasOwnProperty: 1 })).toEqual({
      ok: false,
      problems: [
        '“toString” isn’t something a what-if can change.',
        '“hasOwnProperty” isn’t something a what-if can change.',
      ],
    });
  });

  it('never echoes a flood of unknown names back: at most 10, each cut to 40 characters', () => {
    const flood = Object.fromEntries(
      Array.from({ length: 50 }, (_, i) => [`${String(i).padStart(2, '0')}${'k'.repeat(60)}`, 1]),
    );
    const result = checkWhatIf(flood);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problems).toHaveLength(11);
      expect(result.problems[0]).toBe(`“00${'k'.repeat(38)}…” isn’t something a what-if can change.`);
      expect(result.problems[10]).toBe('And 40 more inputs a what-if can’t change.');
    }
  });

  it('turns a minus zero into zero', () => {
    const check = checkWhatIf({ revenueGrowthPpm: -0, capFirstYearPpm: -0 });
    expect(check.ok && Object.is(check.change.revenueGrowthPpm, 0)).toBe(true);
    expect(check.ok && Object.is(check.change.capFirstYearPpm, 0)).toBe(true);
  });

  it('lists every problem at once', () => {
    const result = checkWhatIf({ revenueGrowthPpm: 900_000, cashFloorCents: 1 });
    expect(result).toEqual({
      ok: false,
      problems: ['Revenue growth must be between −50% and +50% a month.', 'There is no cash floor in V1.'],
    });
  });

  it('hands the engine what it needs: left-out inputs stay left out', () => {
    const check = checkWhatIf({ costGrowthPpm: -20_000, hires: [] });
    expect(check.ok && toCustomInputs(check.change)).toEqual({ costRatePpm: -20_000, hires: [] });
  });

  it('keeps the limits it was given as proposals in one place', () => {
    expect(WHAT_IF_LIMITS).toEqual({
      growthPpm: { min: -500_000, max: 500_000 },
      capPpm: { min: 0, max: 500_000 },
      hireLines: 5,
      people: { min: 1, max: 50 },
      monthlyCostCents: { min: 0, max: 10_000_000 },
      reasonChars: { min: 3, max: 500 },
    });
  });
});

describe('the reason a save needs', () => {
  it('is 3 to 500 characters once trimmed', () => {
    expect(checkReason('  Hiring two engineers in March  ')).toEqual({
      ok: true,
      reason: 'Hiring two engineers in March',
    });
    expect(checkReason('ok')).toEqual({
      ok: false,
      problems: ['A reason of 3 to 500 characters is needed.'],
    });
    expect(checkReason('x'.repeat(501)).ok).toBe(false);
    expect(checkReason(undefined).ok).toBe(false);
  });
});

describe('a bank-account confirmation', () => {
  it('names a QuickBooks account and answers yes or no', () => {
    expect(checkBankAccountConfirmation({ accountId: 'qb:account:35', answer: true })).toEqual({
      ok: true,
      confirmation: { accountId: 'qb:account:35', answer: true },
    });
    expect(checkBankAccountConfirmation({ accountId: 'stripe:po:1', answer: true })).toEqual({
      ok: false,
      problems: ['Only a QuickBooks account can be confirmed.'],
    });
    expect(checkBankAccountConfirmation({ accountId: 'qb:account:35', answer: 'yes' })).toEqual({
      ok: false,
      problems: ['The answer is yes or no.'],
    });
    expect(
      checkBankAccountConfirmation({ accountId: 'qb:account:35', answer: true, balanceCents: 1 }).ok,
    ).toBe(false);
  });
});

describe('who may decide', () => {
  it('the owner, admins and the Advisor (CFO) save a what-if; members and view-only people only try', () => {
    expect(mayDecide('owner')).toBe(true);
    expect(mayDecide('admin')).toBe(true);
    expect(mayDecide('advisor')).toBe(true); // Arnav, 23 Dec 2026: "Yes, CFO can save"
    expect(mayDecide('member')).toBe(false);
    expect(mayDecide('viewer')).toBe(false);
    expect(mayDecide(null)).toBe(false);
  });
});
