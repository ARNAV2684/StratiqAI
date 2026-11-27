import type { Clock, FetchResponseLike, Sleep } from './types';

/**
 * Pacing and retries shared by both API clients. Time and sleeping are injected, so tests run
 * instantly and can prove the waits.
 */

/** Spaces requests so that no more than `requestsPerSecond` leave, however fast the caller asks. */
export interface Pacer {
  /** Resolves when the next request may be sent. */
  wait(): Promise<void>;
}

export function createPacer(options: { requestsPerSecond: number; clock: Clock; sleep: Sleep }): Pacer {
  const gapMs = 1000 / options.requestsPerSecond;
  let nextAt = 0;
  return {
    async wait() {
      const now = options.clock.now();
      const at = Math.max(now, nextAt);
      nextAt = at + gapMs;
      if (at > now) await options.sleep(at - now);
    },
  };
}

export interface RetryOptions {
  /** Retries after the first attempt. */
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  sleep: Sleep;
  /** Returns 0–1. Tests pass `() => 1` for exact waits. */
  random?: () => number;
  /** Called before each wait, for logs and tests. */
  onRetry?: (info: { attempt: number; waitMs: number; reason: string }) => void;
}

/** 429 and 5xx are worth another try. Other 4xx answers are not. */
export const isRetryableStatus = (status: number): boolean => status === 429 || status >= 500;

/** `Retry-After` in seconds, as milliseconds; null when absent or unreadable. */
export function retryAfterMs(response: FetchResponseLike): number | null {
  const header = response.headers.get('retry-after');
  if (!header) return null;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

/**
 * Send a request, retrying on 429, 5xx and network errors with exponential backoff (half to full
 * jitter). A `Retry-After` header wins over the computed wait. Returns the last response when the
 * retries run out, and rethrows the last network error.
 */
export async function sendWithRetries(
  send: () => Promise<FetchResponseLike>,
  options: RetryOptions,
): Promise<FetchResponseLike> {
  const random = options.random ?? Math.random;
  for (let attempt = 0; ; attempt++) {
    let response: FetchResponseLike | null = null;
    let networkError: unknown = null;
    try {
      response = await send();
    } catch (e) {
      networkError = e;
    }
    if (response && !isRetryableStatus(response.status)) return response;
    if (attempt >= options.maxRetries) {
      if (response) return response;
      throw networkError;
    }
    const backoff = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** attempt);
    const jittered = Math.round(backoff * (0.5 + 0.5 * random()));
    const waitMs = (response ? retryAfterMs(response) : null) ?? jittered;
    options.onRetry?.({
      attempt: attempt + 1,
      waitMs,
      reason: response ? `HTTP ${response.status}` : 'network error',
    });
    await options.sleep(waitMs);
  }
}
