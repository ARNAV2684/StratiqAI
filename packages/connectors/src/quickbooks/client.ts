import { createPacer, sendWithRetries } from '../shared/http';
import { silentLogger, type ConnectorLogger } from '../shared/redact';
import {
  arr,
  isJsonObject,
  obj,
  realSleep,
  str,
  systemClock,
  type Clock,
  type FetchLike,
  type FetchResponseLike,
  type JsonObject,
  type Sleep,
} from '../shared/types';
import type { QuickBooksEnvironment } from './oauth';
import type { QuickBooksAccess } from './token-manager';

/**
 * The QuickBooks Online Accounting API client (S7.2). Read-only: every request is a GET, and any
 * other method throws before it is sent.
 *
 * - Sandbox and production have different hosts.
 * - Every request carries `minorversion`, so Intuit's response shape does not shift under us.
 * - Intuit throttles at about 500 requests a minute per company (and fewer for reports). We pace well
 *   below that and retry a 429 with backoff.
 * - A 401 means the access token died early: refresh once and try again.
 */
export const QUICKBOOKS_API_HOSTS: Record<QuickBooksEnvironment, string> = {
  sandbox: 'https://sandbox-quickbooks.api.intuit.com',
  production: 'https://quickbooks.api.intuit.com',
};
export const DEFAULT_MINOR_VERSION = 75;

export class QuickBooksApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Intuit's fault type: `AUTHENTICATION`, `ValidationFault`, `THROTTLE`, `SystemFault` … */
    readonly faultType: string | null,
    readonly code: string | null,
    /** Intuit's request ID (`intuit_tid`), for their support. */
    readonly intuitTid: string | null,
  ) {
    super(message);
    this.name = 'QuickBooksApiError';
  }
  get isAuthFailure(): boolean {
    return this.status === 401 || this.status === 403;
  }
  get isThrottle(): boolean {
    return this.status === 429;
  }
}

export interface QuickBooksClientOptions {
  /** Usually `tokenManager.getAccess`. */
  getAccess: () => Promise<QuickBooksAccess>;
  /** Usually `tokenManager.forceRefresh`. Called once after a 401. */
  forceRefresh?: () => Promise<QuickBooksAccess>;
  environment: QuickBooksEnvironment;
  fetch: FetchLike;
  clock?: Clock;
  sleep?: Sleep;
  logger?: ConnectorLogger;
  minorVersion?: number;
  /** Default 5 a second (300 a minute), under Intuit's limit of about 500 a minute per company. */
  requestsPerSecond?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  random?: () => number;
  /** Tests point this at a fake server. */
  baseUrl?: string;
}

export type QuickBooksParams = Record<string, string | number | undefined>;

export interface QuickBooksQueryPage {
  rows: JsonObject[];
  startPosition: number;
  /** True when the page was full, so another page may exist. */
  mayHaveMore: boolean;
}

export interface QuickBooksClient {
  /** GET a path under `/v3/company/{realm}/`. */
  get(path: string, params?: QuickBooksParams): Promise<JsonObject>;
  /** One page of `SELECT * FROM {entity}`. Positions start at 1. */
  query(
    entity: string,
    options?: { where?: string; startPosition?: number; maxResults?: number },
  ): Promise<QuickBooksQueryPage>;
  /** A report: `GeneralLedger`, `ProfitAndLoss`, `BalanceSheet`. */
  report(name: string, params: QuickBooksParams): Promise<JsonObject>;
  /** The change feed: every listed entity changed since `changedSinceIso`, deletions included. */
  cdc(entities: readonly string[], changedSinceIso: string): Promise<JsonObject>;
  request(method: string, path: string, params?: QuickBooksParams): Promise<JsonObject>;
  readonly requestCount: number;
}

/** Intuit's largest page for the query endpoint. */
export const MAX_QUERY_RESULTS = 1000;

function faultOf(body: unknown): { type: string | null; code: string | null; message: string | null } {
  const fault = obj(body, 'Fault') ?? obj(body, 'fault');
  const first = arr(fault, 'Error')[0] ?? arr(fault, 'error')[0];
  return {
    type: str(fault, 'type'),
    code: str(first, 'code'),
    message: str(first, 'Message') ?? str(first, 'message'),
  };
}

export function createQuickBooksClient(options: QuickBooksClientOptions): QuickBooksClient {
  const clock = options.clock ?? systemClock;
  const sleep = options.sleep ?? realSleep;
  const baseLogger = options.logger ?? silentLogger;
  const pacer = createPacer({ requestsPerSecond: options.requestsPerSecond ?? 5, clock, sleep });
  const host = options.baseUrl ?? QUICKBOOKS_API_HOSTS[options.environment];
  const minorVersion = String(options.minorVersion ?? DEFAULT_MINOR_VERSION);
  let requestCount = 0;

  async function send(
    access: QuickBooksAccess,
    path: string,
    params: QuickBooksParams | undefined,
  ): Promise<FetchResponseLike> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined) qs.append(k, String(v));
    qs.set('minorversion', minorVersion);
    // `{realmId}` in a path (CompanyInfo is addressed by it) is filled in here, so callers never hold it.
    const filled = path.replace(/^\//, '').replace('{realmId}', access.realmId);
    const url = `${host}/v3/company/${access.realmId}/${filled}?${qs.toString()}`;
    const logger = baseLogger.withSecrets([access.accessToken, access.realmId]);
    return sendWithRetries(
      async () => {
        await pacer.wait();
        requestCount++;
        return options.fetch(url, {
          method: 'GET',
          headers: { Authorization: `Bearer ${access.accessToken}`, Accept: 'application/json' },
        });
      },
      {
        maxRetries: options.maxRetries ?? 5,
        baseDelayMs: options.baseDelayMs ?? 1000,
        maxDelayMs: options.maxDelayMs ?? 60_000,
        sleep,
        random: options.random,
        onRetry: (info) => logger.warn(`QuickBooks GET ${path} will be retried`, info),
      },
    );
  }

  async function request(method: string, path: string, params?: QuickBooksParams): Promise<JsonObject> {
    if (method.toUpperCase() !== 'GET')
      throw new Error(`The QuickBooks client is read-only: ${method.toUpperCase()} is refused.`);
    let response = await send(await options.getAccess(), path, params);
    if (response.status === 401 && options.forceRefresh)
      response = await send(await options.forceRefresh(), path, params);
    let body: unknown;
    try {
      body = JSON.parse(await response.text());
    } catch {
      body = null;
    }
    if (!response.ok || !isJsonObject(body)) {
      const fault = faultOf(body);
      // The path, never the full URL: the URL holds the company's realm ID.
      throw new QuickBooksApiError(
        `QuickBooks refused GET ${path}: ${fault.message ?? `HTTP ${response.status}`}`,
        response.status,
        fault.type,
        fault.code,
        response.headers.get('intuit_tid'),
      );
    }
    return body;
  }

  return {
    request,
    get: (path, params) => request('GET', path, params),
    async query(entity, opts = {}) {
      if (!/^[A-Za-z]+$/.test(entity)) throw new Error('A QuickBooks entity name holds letters only.');
      const startPosition = opts.startPosition ?? 1;
      const maxResults = opts.maxResults ?? MAX_QUERY_RESULTS;
      const where = opts.where ? ` WHERE ${opts.where}` : '';
      const body = await request('GET', 'query', {
        query: `SELECT * FROM ${entity}${where} STARTPOSITION ${startPosition} MAXRESULTS ${maxResults}`,
      });
      const rows = arr(obj(body, 'QueryResponse'), entity).filter(isJsonObject);
      return { rows, startPosition, mayHaveMore: rows.length >= maxResults };
    },
    report: (name, params) => request('GET', `reports/${name}`, params),
    cdc: (entities, changedSinceIso) =>
      request('GET', 'cdc', { entities: entities.join(','), changedSince: changedSinceIso }),
    get requestCount() {
      return requestCount;
    },
  };
}
