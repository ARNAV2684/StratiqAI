import { describe, expect, it } from 'vitest';
import { decideRefresh, DEFAULT_REFRESH_POLICY } from './refresh-limiter';

const MIN = 60_000;
const HOUR = 60 * MIN;
const now = Date.UTC(2026, 10, 19, 12);

describe('"Refresh now" rate limit', () => {
  it('allows the first refresh and counts what is left today', () => {
    expect(decideRefresh({ previousRefreshesMs: [], nowMs: now })).toEqual({
      allowed: true,
      remainingToday: 11,
    });
  });

  it('refuses a second refresh inside five minutes and says when to try again', () => {
    const decision = decideRefresh({ previousRefreshesMs: [now - 2 * MIN], nowMs: now });
    expect(decision).toMatchObject({ allowed: false, reason: 'too-soon', retryAfterMs: 3 * MIN });
    expect(decision.allowed ? '' : decision.message).toContain('3 minutes');
    expect(decideRefresh({ previousRefreshesMs: [now - 5 * MIN], nowMs: now }).allowed).toBe(true);
  });

  it('refuses the 13th refresh in 24 hours until the oldest one ages out', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => now - (i + 1) * HOUR);
    const decision = decideRefresh({ previousRefreshesMs: twelve, nowMs: now });
    expect(decision).toMatchObject({ allowed: false, reason: 'daily-limit', retryAfterMs: 12 * HOUR });
    expect(decideRefresh({ previousRefreshesMs: twelve, nowMs: now + 12 * HOUR })).toEqual({
      allowed: true,
      remainingToday: 0,
    });
    // Refreshes older than a day do not count.
    expect(decideRefresh({ previousRefreshesMs: twelve.map((t) => t - 24 * HOUR), nowMs: now }).allowed).toBe(
      true,
    );
  });

  it('refuses while a sync is running', () => {
    expect(decideRefresh({ previousRefreshesMs: [], nowMs: now, syncInProgress: true })).toMatchObject({
      allowed: false,
      reason: 'sync-in-progress',
      retryAfterMs: null,
    });
  });

  it('is per company by construction and follows a custom policy', () => {
    const companyA = [now - MIN];
    const companyB: number[] = [];
    expect(decideRefresh({ previousRefreshesMs: companyA, nowMs: now }).allowed).toBe(false);
    expect(decideRefresh({ previousRefreshesMs: companyB, nowMs: now }).allowed).toBe(true);
    const strict = { minIntervalMs: HOUR, maxPerDay: 2 };
    expect(
      decideRefresh({ previousRefreshesMs: [now - 30 * MIN], nowMs: now, policy: strict }),
    ).toMatchObject({
      reason: 'too-soon',
      retryAfterMs: 30 * MIN,
    });
    expect(DEFAULT_REFRESH_POLICY).toEqual({ minIntervalMs: 5 * MIN, maxPerDay: 12 });
  });

  it('ignores timestamps from the future and is not confused by their order', () => {
    expect(
      decideRefresh({ previousRefreshesMs: [now + HOUR, now - 10 * MIN, now - 20 * MIN], nowMs: now }),
    ).toEqual({
      allowed: true,
      remainingToday: 9,
    });
  });
});
