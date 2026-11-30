/**
 * Nova usage dashboard · the month's questions to Nova, added up for Settings → Nova usage.
 *
 * Pure: the page reads the rows (`@stratiq/db/conversations` `novaUsageReads`) and the company's monthly
 * AI allowance (`@stratiq/ai` `DEFAULT_NOVA_LIMITS`, Arnav 30 Nov 2026: "$20 a month") and passes them in.
 * These are counts of the app's own use, not the company's finances, so ground rule 6 (financial numbers
 * come only from a saved engine run) doesn't apply to them.
 */
import type { NovaAnswerQuality, NovaQuestion } from '@stratiq/db/conversations';

export interface UsageDay {
  /** `YYYY-MM-DD`, UTC (the allowance month is a UTC month). */
  date: string;
  questions: number;
  costMicroUsd: number;
}

export interface UsagePerson {
  userId: string;
  questions: number;
  costMicroUsd: number;
}

export interface UsageModel {
  model: string;
  questions: number;
  costMicroUsd: number;
}

export interface NovaUsageSummary {
  monthFrom: string;
  monthTo: string;
  spentMicroUsd: number;
  budgetMicroUsd: number;
  /** Spent ÷ allowance, 0–1 (can pass 1 by up to one question, see `decideAsk`). */
  spentShare: number;
  questions: number;
  /** Questions with an answer the viewer can read. */
  answersRead: number;
  /** Every day of the month so far, oldest first, including quiet days. */
  days: UsageDay[];
  /** Most questions first. */
  people: UsagePerson[];
  /** Most questions first. */
  models: UsageModel[];
  /** "How sure", over answers that say numbers. */
  sure: { high: number; medium: number; low: number };
  /** Share of answers the number checker passed first time, 0–1; null with no answers. */
  checkedFirstTime: number | null;
  /** Median seconds to answer; null with no timed answers. */
  medianSeconds: number | null;
  /** Answers written by the free stand-in (no API key). */
  standInAnswers: number;
}

const DAY_MS = 86_400_000;

const byQuestionsThenCost = <T extends { questions: number; costMicroUsd: number }>(a: T, b: T) =>
  b.questions - a.questions || b.costMicroUsd - a.costMicroUsd;

export function summarizeNovaUsage(input: {
  questions: readonly NovaQuestion[];
  answers: readonly NovaAnswerQuality[];
  monthFrom: string;
  monthTo: string;
  now: Date;
  budgetMicroUsd: number;
}): NovaUsageSummary {
  const from = Date.parse(input.monthFrom);
  const to = Date.parse(input.monthTo);
  const inMonth = input.questions.filter((q) => {
    const t = Date.parse(q.askedAt);
    return t >= from && t < to;
  });

  // Every day from the 1st to today (or the month's last day, for a past month).
  const lastDay = Math.min(to - 1, input.now.getTime());
  const days = new Map<string, UsageDay>();
  for (let t = from; t <= lastDay; t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10);
    days.set(date, { date, questions: 0, costMicroUsd: 0 });
  }

  const people = new Map<string, UsagePerson>();
  const models = new Map<string, UsageModel>();
  let spent = 0;
  for (const q of inMonth) {
    const cost = Math.max(0, q.costMicroUsd);
    spent += cost;
    const date = q.askedAt.slice(0, 10);
    const day = days.get(date) ?? { date, questions: 0, costMicroUsd: 0 };
    day.questions += 1;
    day.costMicroUsd += cost;
    days.set(date, day);

    const p = people.get(q.userId) ?? { userId: q.userId, questions: 0, costMicroUsd: 0 };
    p.questions += 1;
    p.costMicroUsd += cost;
    people.set(q.userId, p);

    const m = models.get(q.model) ?? { model: q.model, questions: 0, costMicroUsd: 0 };
    m.questions += 1;
    m.costMicroUsd += cost;
    models.set(q.model, m);
  }

  const wanted = new Set(inMonth.map((q) => q.messageId).filter((id): id is string => id !== null));
  const answers = input.answers.filter((a) => wanted.has(a.id));
  const sure = { high: 0, medium: 0, low: 0 };
  let checked = 0;
  let passed = 0;
  let standIn = 0;
  const durations: number[] = [];
  for (const a of answers) {
    if (a.sure) sure[a.sure] += 1;
    if (a.passedFirstTime !== null) {
      checked += 1;
      if (a.passedFirstTime) passed += 1;
    }
    if (a.durationMs !== null && a.durationMs >= 0) durations.push(a.durationMs);
    if (a.standIn) standIn += 1;
  }
  durations.sort((x, y) => x - y);
  const mid = Math.floor(durations.length / 2);
  const median =
    durations.length === 0
      ? null
      : durations.length % 2 === 1
        ? (durations[mid] ?? 0)
        : ((durations[mid - 1] ?? 0) + (durations[mid] ?? 0)) / 2;

  return {
    monthFrom: input.monthFrom,
    monthTo: input.monthTo,
    spentMicroUsd: spent,
    budgetMicroUsd: input.budgetMicroUsd,
    spentShare: input.budgetMicroUsd > 0 ? spent / input.budgetMicroUsd : 0,
    questions: inMonth.length,
    answersRead: answers.length,
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
    people: [...people.values()].sort(byQuestionsThenCost),
    models: [...models.values()].sort(byQuestionsThenCost),
    sure,
    checkedFirstTime: checked === 0 ? null : passed / checked,
    medianSeconds: median === null ? null : median / 1000,
    standInAnswers: standIn,
  };
}

/** Dollars from micro-dollars: "$0.00", "$12.34"; under a cent but not zero shows "under $0.01". */
export function formatMicroUsd(micro: number): string {
  if (micro > 0 && micro < 10_000) return 'under $0.01';
  return `$${(micro / 1_000_000).toFixed(2)}`;
}
