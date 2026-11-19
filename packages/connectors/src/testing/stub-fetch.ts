import type { FetchInit, FetchLike, FetchResponseLike } from '../shared/types';

/** Test helpers: an in-process fetch, so no test ever reaches the network. */
export interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

export function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): FetchResponseLike {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name) => lower[name.toLowerCase()] ?? null },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

export type StubHandler = (call: RecordedCall) => FetchResponseLike | Promise<FetchResponseLike>;

/** A fetch that records every call and answers from `handler`. */
export function stubFetch(handler: StubHandler): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetch: FetchLike = async (url: string, init?: FetchInit) => {
    const call: RecordedCall = {
      url,
      method: init?.method ?? 'GET',
      headers: init?.headers ?? {},
      body: init?.body,
    };
    calls.push(call);
    return handler(call);
  };
  return { fetch, calls };
}

/** A clock tests can move. */
export function fakeClock(startMs: number): {
  now(): number;
  advance(ms: number): void;
  set(ms: number): void;
} {
  let t = startMs;
  return {
    now: () => t,
    advance: (ms) => {
      t += ms;
    },
    set: (ms) => {
      t = ms;
    },
  };
}

/** A test-mode key shaped like Stripe's, built at run time so no key-shaped text sits in the repo. */
export const fakeTestKey = (kind: 'sk' | 'rk' = 'sk'): string => `${kind}_test_${'x'.repeat(24)}`;
export const fakeLiveKey = (): string => `sk_live_${'x'.repeat(24)}`;
