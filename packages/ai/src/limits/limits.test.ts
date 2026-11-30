// S11.5.2 and S11.5.3 · Nova's limits: per person, per company per month, and how long chats are kept.
import { describe, expect, it } from 'vitest';
import { DEFAULT_QUESTION_LIMITS } from '../config';
import {
  DEFAULT_NOVA_LIMITS,
  KEEP_CONVERSATIONS_MONTHS,
  budgetMonth,
  decideAsk,
  isPastRetention,
  retentionCutoff,
} from './limits';

const NOW = Date.parse('2026-11-30T15:00:00Z');
const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
const ago = (ms: number, n: number) => Array.from({ length: n }, (_, i) => NOW - ms - i);

describe('decideAsk (S11.5.2): Arnav, 30 Nov 2026: $20 a month, 20 a minute, 200 a day', () => {
  it('uses the numbers Arnav chose', () => {
    expect(DEFAULT_NOVA_LIMITS).toEqual({ perMinute: 20, perDay: 200, monthlyBudgetMicroUsd: 20_000_000 });
  });

  it('lets a question through with nothing asked and nothing spent', () => {
    expect(decideAsk({ previousAsksMs: [], nowMs: NOW, spentThisMonthMicroUsd: 0 })).toEqual({
      allowed: true,
    });
  });

  it('lets the 20th question in a minute through and stops the 21st, saying when to try again', () => {
    expect(
      decideAsk({ previousAsksMs: ago(10 * SEC, 19), nowMs: NOW, spentThisMonthMicroUsd: 0 }).allowed,
    ).toBe(true);
    const d = decideAsk({ previousAsksMs: ago(10 * SEC, 20), nowMs: NOW, spentThisMonthMicroUsd: 0 });
    expect(d).toMatchObject({ allowed: false, code: 'rate_limited' });
    if (d.allowed) return;
    // The oldest of the 20 was asked 10 seconds (and 19 ms) ago: the minute frees up 19 ms short of 50 seconds.
    expect(d.retryAfterMs).toBe(50 * SEC - 19);
    expect(d.message).toBe(
      "You've asked a lot of questions in the last minute. You can ask again in 50 seconds.",
    );
  });

  it('does not count questions older than a minute towards the minute limit', () => {
    expect(
      decideAsk({ previousAsksMs: ago(61 * SEC, 20), nowMs: NOW, spentThisMonthMicroUsd: 0 }).allowed,
    ).toBe(true);
  });

  it("stops the 201st question in 24 hours and says when today's limit frees up", () => {
    expect(
      decideAsk({ previousAsksMs: ago(2 * HOUR, 199), nowMs: NOW, spentThisMonthMicroUsd: 0 }).allowed,
    ).toBe(true);
    const d = decideAsk({ previousAsksMs: ago(2 * HOUR, 200), nowMs: NOW, spentThisMonthMicroUsd: 0 });
    expect(d).toMatchObject({ allowed: false, code: 'rate_limited' });
    if (d.allowed) return;
    expect(d.retryAfterMs).toBe(22 * HOUR - 199);
    expect(d.message).toBe("You've asked 200 questions in the last day. You can ask again in 22 hours.");
  });

  it('ignores ask times in the future (a clock that jumped)', () => {
    expect(
      decideAsk({ previousAsksMs: ago(-5 * MIN, 50), nowMs: NOW, spentThisMonthMicroUsd: 0 }).allowed,
    ).toBe(true);
  });

  it("stops a question once one more at its cost cap could pass the company's $20, until the 1st", () => {
    const cap = DEFAULT_QUESTION_LIMITS.costLimitMicroUsd;
    const justUnder = 20_000_000 - cap;
    expect(decideAsk({ previousAsksMs: [], nowMs: NOW, spentThisMonthMicroUsd: justUnder }).allowed).toBe(
      true,
    );
    const d = decideAsk({ previousAsksMs: [], nowMs: NOW, spentThisMonthMicroUsd: justUnder + 1 });
    expect(d).toMatchObject({ allowed: false, code: 'budget_reached' });
    if (d.allowed) return;
    expect(d.retryAfterMs).toBe(Date.parse('2026-12-01T00:00:00Z') - NOW);
    expect(d.message).toBe(
      "Nova has used this month's AI allowance for your company. She can answer again from 1 December.",
    );
  });

  it('puts the budget before the rate limit: waiting a minute would not help', () => {
    const d = decideAsk({ previousAsksMs: ago(SEC, 20), nowMs: NOW, spentThisMonthMicroUsd: 20_000_000 });
    expect(d).toMatchObject({ allowed: false, code: 'budget_reached' });
  });

  it('takes other limits (an admin override later) and a different per-question cap', () => {
    const d = decideAsk({
      previousAsksMs: ago(SEC, 2),
      nowMs: NOW,
      spentThisMonthMicroUsd: 0,
      limits: { perMinute: 2, perDay: 10, monthlyBudgetMicroUsd: 1_000_000 },
    });
    expect(d).toMatchObject({ allowed: false, code: 'rate_limited' });
    expect(
      decideAsk({
        previousAsksMs: [],
        nowMs: NOW,
        spentThisMonthMicroUsd: 900_001,
        questionCostLimitMicroUsd: 100_000,
        limits: { perMinute: 2, perDay: 10, monthlyBudgetMicroUsd: 1_000_000 },
      }),
    ).toMatchObject({ allowed: false, code: 'budget_reached' });
  });
});

describe('budgetMonth (S11.5.2): the month the spend is added up over', () => {
  it('is the calendar month in UTC, from the 1st to the 1st', () => {
    expect(budgetMonth(new Date(NOW))).toEqual({
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-12-01T00:00:00.000Z',
    });
  });

  it('rolls over the year', () => {
    expect(budgetMonth(new Date('2026-12-31T23:59:59Z'))).toEqual({
      from: '2026-12-01T00:00:00.000Z',
      to: '2027-01-01T00:00:00.000Z',
    });
  });
});

describe('retention (S11.5.3): Arnav, 30 Nov 2026: keep chats 12 months', () => {
  it('keeps chats 12 months', () => {
    expect(KEEP_CONVERSATIONS_MONTHS).toBe(12);
  });

  it('cuts off 12 months before now, same day and time', () => {
    expect(retentionCutoff(new Date(NOW))).toBe('2025-11-30T15:00:00.000Z');
  });

  it('clamps to the end of a shorter month (29 Feb has no twin)', () => {
    expect(retentionCutoff(new Date('2028-02-29T10:00:00Z'))).toBe('2027-02-28T10:00:00.000Z');
    expect(retentionCutoff(new Date('2027-03-31T10:00:00Z'), 1)).toBe('2027-02-28T10:00:00.000Z');
  });

  it('deletes a chat whose last message is older than the cut-off, and keeps one used since', () => {
    expect(isPastRetention('2025-11-30T14:59:59Z', new Date(NOW))).toBe(true);
    expect(isPastRetention('2025-11-30T15:00:00Z', new Date(NOW))).toBe(false);
    expect(isPastRetention('2026-11-29T09:00:00Z', new Date(NOW))).toBe(false);
  });

  it('never deletes on a date it cannot read', () => {
    expect(isPastRetention('not a date', new Date(NOW))).toBe(false);
  });
});
