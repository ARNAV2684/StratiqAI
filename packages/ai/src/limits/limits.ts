/**
 * S11.5.2 and S11.5.3 · Nova's limits, as pure rules the route asks before each question.
 *
 * Arnav's choices (30 Nov 2026, multiple choice): "$20 a month (Recommended)" of AI spend per company,
 * "20 a minute, 200 a day (Recommended)" per person, and "12 months (Recommended)" to keep a chat.
 *
 * The route gathers the inputs from the database (this person's ask times in the last day, the
 * company's spend this month from the saved answers' `costMicroUsd`) and refuses with `429` and the
 * `rate_limited` or `budget_reached` code when a rule says no. Nothing here reads a clock or a table.
 */
import { DEFAULT_QUESTION_LIMITS } from '../config';

export interface NovaLimits {
  /** Questions one person may ask in any rolling minute. */
  perMinute: number;
  /** Questions one person may ask in any rolling 24 hours. */
  perDay: number;
  /** AI spend one company may use in a calendar month (UTC), in micro-dollars. */
  monthlyBudgetMicroUsd: number;
}

export const DEFAULT_NOVA_LIMITS: NovaLimits = {
  perMinute: 20,
  perDay: 200,
  monthlyBudgetMicroUsd: 20_000_000,
};

/** How long a chat is kept after its last message (Arnav, 30 Nov 2026). Anyone can delete one sooner. */
export const KEEP_CONVERSATIONS_MONTHS = 12;

export type AskDecision =
  | { allowed: true }
  | {
      allowed: false;
      code: 'rate_limited' | 'budget_reached';
      /** How long until a question is allowed again. */
      retryAfterMs: number;
      /** Plain English for the chat. */
      message: string;
    };

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 3600_000;

const wait = (ms: number): string => {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'}`;
  const h = Math.ceil(m / 60);
  return `${h} hour${h === 1 ? '' : 's'}`;
};

/** The calendar month (UTC) a company's AI spend is added up over: from the 1st to the next 1st. */
export function budgetMonth(now: Date): { from: string; to: string } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  return {
    from: new Date(Date.UTC(y, m, 1)).toISOString(),
    to: new Date(Date.UTC(y, m + 1, 1)).toISOString(),
  };
}

/**
 * May this person ask Nova a question now?
 *
 * The budget comes first: when it is used up, waiting a minute would not help. A question is refused
 * once one more at its cost cap (S11.2.3) could take the month past the budget, so the month stays
 * within it by up to one model turn (the cap is checked before each turn, not during one).
 */
export function decideAsk(input: {
  /** When this person's earlier questions were accepted (milliseconds), any order. */
  previousAsksMs: readonly number[];
  nowMs: number;
  /** The company's AI spend so far this month (`budgetMonth`), in micro-dollars. */
  spentThisMonthMicroUsd: number;
  /** One question's cost cap; defaults to S11.2.3's. */
  questionCostLimitMicroUsd?: number;
  limits?: NovaLimits;
}): AskDecision {
  const limits = input.limits ?? DEFAULT_NOVA_LIMITS;
  const cap = input.questionCostLimitMicroUsd ?? DEFAULT_QUESTION_LIMITS.costLimitMicroUsd;

  if (input.spentThisMonthMicroUsd + cap > limits.monthlyBudgetMicroUsd) {
    const next = new Date(budgetMonth(new Date(input.nowMs)).to);
    const day = next.toLocaleString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    return {
      allowed: false,
      code: 'budget_reached',
      retryAfterMs: next.getTime() - input.nowMs,
      message: `Nova has used this month's AI allowance for your company. She can answer again from ${day}.`,
    };
  }

  const past = input.previousAsksMs.filter((t) => t <= input.nowMs).sort((a, b) => a - b);
  const window = (span: number, max: number) => {
    const inside = past.filter((t) => input.nowMs - t < span);
    if (inside.length < max) return null;
    // The window frees up when the oldest question that still counts leaves it.
    const oldestCounting = inside[inside.length - max] ?? input.nowMs;
    return oldestCounting + span - input.nowMs;
  };

  const minute = window(MINUTE_MS, limits.perMinute);
  if (minute !== null)
    return {
      allowed: false,
      code: 'rate_limited',
      retryAfterMs: minute,
      message: `You've asked a lot of questions in the last minute. You can ask again in ${wait(minute)}.`,
    };

  const day = window(DAY_MS, limits.perDay);
  if (day !== null)
    return {
      allowed: false,
      code: 'rate_limited',
      retryAfterMs: day,
      message: `You've asked ${limits.perDay} questions in the last day. You can ask again in ${wait(day)}.`,
    };

  return { allowed: true };
}

/**
 * The cut-off for keeping chats: a chat whose last message is older is deleted. Same day and time
 * `months` earlier, clamped to the end of a shorter month (29 Feb → 28 Feb).
 */
export function retentionCutoff(now: Date, months: number = KEEP_CONVERSATIONS_MONTHS): string {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() - months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(
      y,
      m,
      Math.min(now.getUTCDate(), lastDay),
      now.getUTCHours(),
      now.getUTCMinutes(),
      now.getUTCSeconds(),
      now.getUTCMilliseconds(),
    ),
  ).toISOString();
}

/** True when a chat's last message is older than the cut-off. A date that can't be read is kept. */
export function isPastRetention(
  lastMessageAt: string,
  now: Date,
  months: number = KEEP_CONVERSATIONS_MONTHS,
): boolean {
  const t = Date.parse(lastMessageAt);
  if (Number.isNaN(t)) return false;
  return t < Date.parse(retentionCutoff(now, months));
}
