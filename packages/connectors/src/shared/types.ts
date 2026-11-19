/**
 * Small shared types for both connectors. Nothing here talks to the network, the database or the
 * environment: every outside thing (fetch, the clock, sleeping, the stores) is passed in.
 */

/** Which outside system a record came from. */
export type Source = 'stripe' | 'quickbooks';

/** The part of a fetch response the connectors use. The global `fetch` satisfies it. */
export interface FetchResponseLike {
  status: number;
  ok: boolean;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}

export interface FetchInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

/** An injected fetch. Tests pass a stub, so no test ever reaches the network. */
export type FetchLike = (url: string, init?: FetchInit) => Promise<FetchResponseLike>;

/** An injected clock: milliseconds since 1970. */
export interface Clock {
  now(): number;
}

/** An injected sleep, so tests never really wait. */
export type Sleep = (ms: number) => Promise<void>;

export const systemClock: Clock = { now: () => Date.now() };
export const realSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A JSON object as it arrives from an API. */
export type JsonObject = { [key: string]: unknown };

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Read a string field from an unknown JSON object, or null. */
export function str(obj: unknown, key: string): string | null {
  if (!isJsonObject(obj)) return null;
  const v = obj[key];
  return typeof v === 'string' ? v : null;
}

/** Read a finite number field from an unknown JSON object, or null. */
export function num(obj: unknown, key: string): number | null {
  if (!isJsonObject(obj)) return null;
  const v = obj[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Read a boolean field from an unknown JSON object, or null. */
export function bool(obj: unknown, key: string): boolean | null {
  if (!isJsonObject(obj)) return null;
  const v = obj[key];
  return typeof v === 'boolean' ? v : null;
}

/** Read a nested object field, or null. */
export function obj(value: unknown, key: string): JsonObject | null {
  if (!isJsonObject(value)) return null;
  const v = value[key];
  return isJsonObject(v) ? v : null;
}

/** Read an array field, or an empty array. */
export function arr(value: unknown, key: string): unknown[] {
  if (!isJsonObject(value)) return [];
  const v = value[key];
  return Array.isArray(v) ? v : [];
}

/** Stripe and Intuit both send a reference either as an ID string or as an expanded object with `id`. */
export function idOf(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (isJsonObject(value)) {
    const id = value.id;
    if (typeof id === 'string') return id;
  }
  return null;
}

/** Seconds since 1970 → ISO string, or null. */
export function isoFromSeconds(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return null;
  return new Date(seconds * 1000).toISOString();
}
