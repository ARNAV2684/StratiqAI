import { createPacer, sendWithRetries, type Pacer } from '../shared/http';
import { silentLogger, type ConnectorLogger } from '../shared/redact';
import {
  arr,
  bool,
  isJsonObject,
  obj,
  realSleep,
  str,
  systemClock,
  type Clock,
  type FetchLike,
  type JsonObject,
  type Sleep,
} from '../shared/types';
import { assertTestModeCredentials, authHeaders, type StripeCredentials } from './credentials';

/**
 * The read-only Stripe API client for a client's own account (S6.2.1, S6.2.2).
 *
 * Two guards are built in and cannot be switched off:
 * 1. **GET only.** `request` throws on any other method before anything is sent.
 * 2. **Test-mode keys only.** A key that is not `sk_test_…` or `rk_test_…` throws when the client is
 *    created. Reading live accounts is a launch decision (S16) and will be a deliberate code change.
 */
export const STRIPE_API_BASE = 'https://api.stripe.com/v1';

/** Query values. An array becomes a repeated `key[]` (for `expand`). */
export type StripeParams = Record<string, string | number | boolean | string[] | undefined>;

export interface StripeListPage {
  data: JsonObject[];
  hasMore: boolean;
  /** The ID to pass as `starting_after` for the next page; null when the page is empty. */
  lastId: string | null;
}

export class StripeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Stripe's `error.type`, e.g. `invalid_request_error`. */
    readonly type: string | null,
    readonly code: string | null,
    readonly requestId: string | null,
  ) {
    super(message);
    this.name = 'StripeApiError';
  }
  /** The key was revoked or the account disconnected us: the connection is broken, not the request. */
  get isAuthFailure(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

/**
 * The Stripe API version every request pins (Arnav, 19 Nov 2026; ADR-0072 as changed in
 * stabilization ST5): every connected account answers in the same shape. It is the version the
 * practice sandbox answers with. Moving to a newer version is a deliberate change with a test run.
 */
export const STRIPE_DATA_API_VERSION = '2026-10-28.endive';

export interface StripeDataClientOptions {
  credentials: StripeCredentials;
  fetch: FetchLike;
  clock?: Clock;
  sleep?: Sleep;
  logger?: ConnectorLogger;
  /** Stripe allows 25 read requests a second in test mode and 100 in live mode. Default 10. */
  requestsPerSecond?: number;
  /** Retries on 429, 5xx and network errors. Default 5. */
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  random?: () => number;
  /** `Stripe-Version`. Defaults to `STRIPE_DATA_API_VERSION`; tests may override it. */
  apiVersion?: string;
  /** Tests point this at a fake server. */
  baseUrl?: string;
}

export interface StripeDataClient {
  /** GET one object or one list page, parsed. Throws `StripeApiError` on a refusal. */
  get(path: string, params?: StripeParams): Promise<JsonObject>;
  /** GET one page of a list endpoint. */
  listPage(path: string, params?: StripeParams, startingAfter?: string | null): Promise<StripeListPage>;
  /** The only way a request leaves. Throws on any method but GET. */
  request(method: string, path: string, params?: StripeParams): Promise<JsonObject>;
  /** How many HTTP requests were sent (retries included). */
  readonly requestCount: number;
}

function toQuery(params: StripeParams | undefined): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined) continue;
    if (Array.isArray(value)) for (const v of value) qs.append(`${key}[]`, v);
    else qs.append(key, String(value));
  }
  const text = qs.toString();
  return text ? `?${text}` : '';
}

export function createStripeDataClient(options: StripeDataClientOptions): StripeDataClient {
  assertTestModeCredentials(options.credentials);
  const clock = options.clock ?? systemClock;
  const sleep = options.sleep ?? realSleep;
  const logger = (options.logger ?? silentLogger).withSecrets([
    options.credentials.kind === 'direct-key' ? options.credentials.key : options.credentials.platformKey,
    options.credentials.kind === 'connect' ? options.credentials.accountId : null,
  ]);
  const pacer: Pacer = createPacer({ requestsPerSecond: options.requestsPerSecond ?? 10, clock, sleep });
  const base = options.baseUrl ?? STRIPE_API_BASE;
  const headers: Record<string, string> = { ...authHeaders(options.credentials) };
  headers['Stripe-Version'] = options.apiVersion ?? STRIPE_DATA_API_VERSION;
  let requestCount = 0;

  async function request(method: string, path: string, params?: StripeParams): Promise<JsonObject> {
    if (method.toUpperCase() !== 'GET')
      throw new Error(`The Stripe data client is read-only: ${method.toUpperCase()} is refused.`);
    const url = `${base}/${path.replace(/^\//, '')}${toQuery(params)}`;
    const response = await sendWithRetries(
      async () => {
        await pacer.wait();
        requestCount++;
        return options.fetch(url, { method: 'GET', headers });
      },
      {
        maxRetries: options.maxRetries ?? 5,
        baseDelayMs: options.baseDelayMs ?? 500,
        maxDelayMs: options.maxDelayMs ?? 30_000,
        sleep,
        random: options.random,
        onRetry: (info) => logger.warn(`Stripe GET ${path} will be retried`, info),
      },
    );
    let body: unknown;
    try {
      body = JSON.parse(await response.text());
    } catch {
      body = null;
    }
    if (!response.ok || !isJsonObject(body)) {
      const error = obj(body, 'error');
      throw new StripeApiError(
        `Stripe refused GET ${path}: ${str(error, 'message') ?? `HTTP ${response.status}`}`,
        response.status,
        str(error, 'type'),
        str(error, 'code'),
        response.headers.get('request-id'),
      );
    }
    return body;
  }

  return {
    request,
    get: (path, params) => request('GET', path, params),
    async listPage(path, params, startingAfter) {
      const body = await request('GET', path, {
        limit: 100,
        ...params,
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      });
      const data = arr(body, 'data').filter(isJsonObject);
      return { data, hasMore: bool(body, 'has_more') === true, lastId: str(data.at(-1), 'id') };
    },
    get requestCount() {
      return requestCount;
    },
  };
}
