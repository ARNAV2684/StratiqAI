/**
 * Rate limiting behind an interface (S3.3.1). The in-memory limiter is right for one server
 * process: local development, CI and a single instance. A shared store (for example Upstash or a
 * Postgres table) can implement the same interface when the app runs on several instances.
 */
export interface RateLimitResult {
  allowed: boolean;
  /** Attempts left in the current window. */
  remaining: number;
  /** How long to wait before the next attempt is allowed. 0 when allowed. */
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check(key: string): Promise<RateLimitResult>;
}

export interface MemoryLimiterOptions {
  /** Attempts allowed per window. */
  limit: number;
  windowMs: number;
  /** Clock, for tests. */
  now?: () => number;
  /** Upper bound on tracked keys, so a flood of addresses can't grow memory without limit. */
  maxKeys?: number;
}

/** A sliding window per key: at most `limit` attempts in any `windowMs`. */
export function memoryRateLimiter(options: MemoryLimiterOptions): RateLimiter {
  const { limit, windowMs, now = Date.now, maxKeys = 10_000 } = options;
  const hits = new Map<string, number[]>();

  const prune = (at: number) => {
    for (const [key, times] of hits) {
      const kept = times.filter((t) => at - t < windowMs);
      if (kept.length) hits.set(key, kept);
      else hits.delete(key);
    }
    // Still too many: drop the oldest keys (Map keeps insertion order).
    for (const key of hits.keys()) {
      if (hits.size <= maxKeys) break;
      hits.delete(key);
    }
  };

  return {
    async check(key) {
      const at = now();
      if (hits.size >= maxKeys) prune(at);
      const recent = (hits.get(key) ?? []).filter((t) => at - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        const oldest = recent[0] ?? at;
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - at) / 1000)),
        };
      }
      recent.push(at);
      hits.set(key, recent);
      return { allowed: true, remaining: limit - recent.length, retryAfterSeconds: 0 };
    },
  };
}

type LimiterName =
  | 'leads'
  | 'leads-email'
  | 'sign-in'
  | 'two-step-code'
  | 'password-reset'
  | 'invite-resend'
  | 'invite-resend-email'
  | 'nova-voice'
  | 'nova-ask-practice'
  | 'feedback';

const RULES: Record<LimiterName, { limit: number; windowMs: number }> = {
  // The public form: 5 submissions per 10 minutes from one address.
  leads: { limit: 5, windowMs: 10 * 60_000 },
  // The same work email: 3 forms a day, so the thank-you email can't be used to flood an inbox (ST3).
  'leads-email': { limit: 3, windowMs: 24 * 60 * 60_000 },
  'sign-in': { limit: 20, windowMs: 5 * 60_000 },
  // Codes from the phone (SEC3.A), per person: a code has a million values, so guessing gets nowhere.
  'two-step-code': { limit: 10, windowMs: 10 * 60_000 },
  'password-reset': { limit: 5, windowMs: 10 * 60_000 },
  'invite-resend': { limit: 5, windowMs: 10 * 60_000 },
  // "Ask for a new link" for one email address: 3 an hour, from wherever it is asked (SEC4.B).
  'invite-resend-email': { limit: 3, windowMs: 60 * 60_000 },
  // Nova's voice (ElevenLabs): each new line costs credits, so 60 new lines per 10 minutes per address.
  'nova-voice': { limit: 60, windowMs: 10 * 60_000 },
  // Nova's chat on the practice tour (S11.4.1): no sign-in and free (the stand-in), but it still does work,
  // so 30 questions per 10 minutes per address. A signed-in member has Nova's own limits (S11.5.2).
  'nova-ask-practice': { limit: 30, windowMs: 10 * 60_000 },
  // "Send feedback" (review fix 16, 6 Dec 2026): 10 notes an hour per person.
  feedback: { limit: 10, windowMs: 60 * 60_000 },
};

const globalLimiters = globalThis as unknown as { __sqLimiters?: Map<string, RateLimiter> };

/** One limiter per name for the life of the server process (it survives dev hot reloads). */
export function limiter(name: LimiterName): RateLimiter {
  globalLimiters.__sqLimiters ??= new Map();
  let found = globalLimiters.__sqLimiters.get(name);
  if (!found) {
    found = memoryRateLimiter(RULES[name]);
    globalLimiters.__sqLimiters.set(name, found);
  }
  return found;
}
