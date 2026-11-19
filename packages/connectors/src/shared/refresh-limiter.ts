/**
 * "Refresh now" rate limit, per company and per source (S6.3.3, S7.3.5). Pure: the caller passes in
 * when earlier refreshes were asked for and what time it is, and gets a decision back. It stores
 * nothing. The caller keeps the timestamps (the `sync_runs` rows of kind `refresh` are enough).
 */
export interface RefreshPolicy {
  /** The shortest gap between two refreshes. */
  minIntervalMs: number;
  /** The most refreshes in any rolling 24 hours. */
  maxPerDay: number;
}

/** One refresh every 5 minutes, at most 12 a day. A sync already running also blocks a new one. */
export const DEFAULT_REFRESH_POLICY: RefreshPolicy = { minIntervalMs: 5 * 60_000, maxPerDay: 12 };

const DAY_MS = 24 * 3600_000;

export type RefreshDecision =
  | { allowed: true; remainingToday: number }
  | {
      allowed: false;
      reason: 'sync-in-progress' | 'too-soon' | 'daily-limit';
      /** How long until a refresh is allowed again. Null while a sync is running (no fixed time). */
      retryAfterMs: number | null;
      /** Plain English for the button's hint. */
      message: string;
    };

const minutes = (ms: number): string => {
  const m = Math.ceil(ms / 60_000);
  return m >= 60
    ? `${Math.ceil(m / 60)} hour${Math.ceil(m / 60) === 1 ? '' : 's'}`
    : `${m} minute${m === 1 ? '' : 's'}`;
};

export function decideRefresh(input: {
  /** When this company's earlier refreshes of this source were accepted (milliseconds). Any order. */
  previousRefreshesMs: readonly number[];
  nowMs: number;
  /** True while a sync for this company and source is running. */
  syncInProgress?: boolean;
  policy?: RefreshPolicy;
}): RefreshDecision {
  const policy = input.policy ?? DEFAULT_REFRESH_POLICY;
  if (input.syncInProgress)
    return {
      allowed: false,
      reason: 'sync-in-progress',
      retryAfterMs: null,
      message: 'A refresh is already running.',
    };
  const past = input.previousRefreshesMs.filter((t) => t <= input.nowMs).sort((a, b) => a - b);
  const last = past.at(-1);
  if (last !== undefined && input.nowMs - last < policy.minIntervalMs) {
    const retryAfterMs = policy.minIntervalMs - (input.nowMs - last);
    return {
      allowed: false,
      reason: 'too-soon',
      retryAfterMs,
      message: `Your data was refreshed moments ago. You can refresh again in ${minutes(retryAfterMs)}.`,
    };
  }
  const today = past.filter((t) => input.nowMs - t < DAY_MS);
  if (today.length >= policy.maxPerDay) {
    // The window frees up when the oldest refresh that still counts turns 24 hours old.
    const oldestCounting = today[today.length - policy.maxPerDay] ?? today[0] ?? input.nowMs;
    const retryAfterMs = oldestCounting + DAY_MS - input.nowMs;
    return {
      allowed: false,
      reason: 'daily-limit',
      retryAfterMs,
      message: `You have used today's ${policy.maxPerDay} refreshes. You can refresh again in ${minutes(retryAfterMs)}. Your data also refreshes by itself every night.`,
    };
  }
  return { allowed: true, remainingToday: policy.maxPerDay - today.length - 1 };
}
