import { describe, expect, it } from 'vitest';
import type { NovaAnswerQuality, NovaQuestion } from '@stratiq/db/conversations';
import { formatMicroUsd, summarizeNovaUsage } from './summary';

const q = (over: Partial<NovaQuestion>): NovaQuestion => ({
  id: 'q',
  userId: 'ana',
  askedAt: '2026-11-03T10:00:00.000Z',
  costMicroUsd: 0,
  model: 'claude',
  messageId: null,
  ...over,
});

const a = (over: Partial<NovaAnswerQuality>): NovaAnswerQuality => ({
  id: 'm',
  kind: 'answer',
  sure: null,
  passedFirstTime: null,
  durationMs: null,
  standIn: false,
  ...over,
});

const month = {
  monthFrom: '2026-11-01T00:00:00.000Z',
  monthTo: '2026-12-01T00:00:00.000Z',
  now: new Date('2026-11-05T12:00:00.000Z'),
  budgetMicroUsd: 20_000_000,
};

describe('summarizeNovaUsage', () => {
  it('shows every day so far and an empty month as zeros', () => {
    const s = summarizeNovaUsage({ ...month, questions: [], answers: [] });
    expect(s.days.map((d) => d.date)).toEqual([
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
    ]);
    expect(s.questions).toBe(0);
    expect(s.spentShare).toBe(0);
    expect(s.checkedFirstTime).toBeNull();
    expect(s.medianSeconds).toBeNull();
  });

  it('adds up spend by day, person and model, and leaves out other months', () => {
    const s = summarizeNovaUsage({
      ...month,
      questions: [
        q({ id: '1', userId: 'ana', costMicroUsd: 5_000_000 }),
        q({ id: '2', userId: 'ben', costMicroUsd: 1_000_000, askedAt: '2026-11-05T09:00:00.000Z' }),
        q({ id: '3', userId: 'ana', costMicroUsd: 2_000_000, model: 'stand-in' }),
        q({ id: '4', userId: 'ana', costMicroUsd: 9_000_000, askedAt: '2026-10-31T23:59:59.000Z' }),
      ],
      answers: [],
    });
    expect(s.questions).toBe(3);
    expect(s.spentMicroUsd).toBe(8_000_000);
    expect(s.spentShare).toBeCloseTo(0.4);
    expect(s.days.find((d) => d.date === '2026-11-03')).toEqual({
      date: '2026-11-03',
      questions: 2,
      costMicroUsd: 7_000_000,
    });
    expect(s.people).toEqual([
      { userId: 'ana', questions: 2, costMicroUsd: 7_000_000 },
      { userId: 'ben', questions: 1, costMicroUsd: 1_000_000 },
    ]);
    expect(s.models.map((m) => m.model)).toEqual(['claude', 'stand-in']);
  });

  it('reads quality only from this month’s answers', () => {
    const s = summarizeNovaUsage({
      ...month,
      questions: [
        q({ id: '1', messageId: 'm1' }),
        q({ id: '2', messageId: 'm2' }),
        q({ id: '3', messageId: 'm3' }),
        q({ id: '4', messageId: null }),
      ],
      answers: [
        a({ id: 'm1', sure: 'high', passedFirstTime: true, durationMs: 2000 }),
        a({ id: 'm2', sure: 'low', passedFirstTime: false, durationMs: 6000, standIn: true }),
        a({ id: 'm3', passedFirstTime: true, durationMs: 4000 }),
        a({ id: 'other', sure: 'high', passedFirstTime: false }),
      ],
    });
    expect(s.answersRead).toBe(3);
    expect(s.sure).toEqual({ high: 1, medium: 0, low: 1 });
    expect(s.checkedFirstTime).toBeCloseTo(2 / 3);
    expect(s.medianSeconds).toBe(4);
    expect(s.standInAnswers).toBe(1);
  });

  it('stops the days at the month’s end for a past month', () => {
    const s = summarizeNovaUsage({
      ...month,
      now: new Date('2027-01-10T00:00:00Z'),
      questions: [],
      answers: [],
    });
    expect(s.days).toHaveLength(30);
    expect(s.days.at(-1)?.date).toBe('2026-11-30');
  });
});

describe('formatMicroUsd', () => {
  it('shows dollars and cents', () => {
    expect(formatMicroUsd(0)).toBe('$0.00');
    expect(formatMicroUsd(5_000)).toBe('under $0.01');
    expect(formatMicroUsd(12_345_678)).toBe('$12.35');
  });
});
