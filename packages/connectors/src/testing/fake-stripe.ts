import type { FetchLike, FetchResponseLike, JsonObject } from '../shared/types';
import { jsonResponse, type RecordedCall } from './stub-fetch';

/**
 * A fake Stripe API that lives inside the test process (S6.6.1). It answers the list endpoints from
 * data the test gives it, with Stripe's paging (`limit`, `starting_after`, `has_more`), the
 * `created[gte]` filter, and invoice line paging. Nothing reaches the network.
 *
 * It refuses anything but GET and records the attempt, so a test can assert that none happened.
 */
export interface FakeStripeData {
  /** Keyed by list path: `customers`, `invoices`, `events` … Each list is newest first, like Stripe's. */
  lists: Record<string, JsonObject[]>;
  /** Every line of an invoice, for `/invoices/{id}/lines`. Only needed for invoices with more than one page. */
  invoiceLines?: Record<string, JsonObject[]>;
}

export interface FakeStripe {
  fetch: FetchLike;
  calls: RecordedCall[];
  /** Requests that were not GET. Must stay empty. */
  nonGetCalls: RecordedCall[];
  data: FakeStripeData;
  /**
   * Make upcoming requests fail. The hook sees each call and its position (1 = first request ever) and
   * returns a response to send instead, throws to simulate a dropped connection, or returns null to
   * let the request through.
   */
  intercept(hook: ((call: RecordedCall, n: number) => FetchResponseLike | null) | null): void;
}

const errorBody = (message: string, type = 'invalid_request_error') => ({ error: { message, type } });

export function createFakeStripe(data: FakeStripeData, options: { defaultLimit?: number } = {}): FakeStripe {
  const calls: RecordedCall[] = [];
  const nonGetCalls: RecordedCall[] = [];
  let hook: ((call: RecordedCall, n: number) => FetchResponseLike | null) | null = null;

  const page = (items: JsonObject[], url: URL, path: string): FetchResponseLike => {
    const limit = Math.min(100, Number(url.searchParams.get('limit') ?? options.defaultLimit ?? 10));
    const after = url.searchParams.get('starting_after');
    const gte = url.searchParams.get('created[gte]');
    const status = url.searchParams.get('status');
    let list = items;
    if (gte !== null) list = list.filter((o) => typeof o.created === 'number' && o.created >= Number(gte));
    // `?payout=po_…` lists what one payout paid out. The fake reads a test-only `_payout` field;
    // real balance transactions don't carry the payout.
    const payout = url.searchParams.get('payout');
    if (payout !== null) list = list.filter((o) => o._payout === payout);
    // Test clocks: Stripe leaves clock objects out of plain lists. The fake marks them with a test-only
    // `_clock` field and returns them only when asked by `test_clock` or `customer`.
    const testClock = url.searchParams.get('test_clock');
    const customer = url.searchParams.get('customer');
    if (testClock !== null) list = list.filter((o) => o._clock === testClock);
    else if (customer !== null) list = list.filter((o) => o.customer === customer);
    else list = list.filter((o) => o._clock === undefined);
    if (status !== null && status !== 'all') list = list.filter((o) => o.status === status);
    else if (path === 'subscriptions' && status === null) list = list.filter((o) => o.status !== 'canceled');
    let start = 0;
    if (after !== null) {
      const at = list.findIndex((o) => o.id === after);
      if (at < 0) return jsonResponse(400, errorBody(`No such object: '${after}'`));
      start = at + 1;
    }
    const slice = list.slice(start, start + limit);
    return jsonResponse(200, {
      object: 'list',
      url: `/v1/${path}`,
      has_more: start + limit < list.length,
      data: slice,
    });
  };

  const fetch: FetchLike = async (rawUrl, init) => {
    const call: RecordedCall = {
      url: rawUrl,
      method: init?.method ?? 'GET',
      headers: init?.headers ?? {},
      body: init?.body,
    };
    calls.push(call);
    if (call.method.toUpperCase() !== 'GET') {
      nonGetCalls.push(call);
      return jsonResponse(405, errorBody('The fake Stripe is read-only.'));
    }
    const intercepted = hook?.(call, calls.length);
    if (intercepted) return intercepted;
    if (!/^Bearer (sk|rk)_test_/.test(call.headers.Authorization ?? ''))
      return jsonResponse(401, errorBody('Invalid API Key provided', 'invalid_request_error'));

    const url = new URL(rawUrl);
    const path = url.pathname.replace(/^\/v1\//, '');
    const lines = path.match(/^invoices\/([^/]+)\/lines$/);
    if (lines) {
      const id = lines[1] ?? '';
      const all = data.invoiceLines?.[id];
      if (!all) return jsonResponse(404, errorBody(`No such invoice: '${id}'`));
      return page(all, url, path);
    }
    const list = data.lists[path];
    if (list) return page(list, url, path);
    const single = path.match(/^([a-z_]+)\/([^/]+)$/);
    if (single) {
      const found = data.lists[single[1] ?? '']?.find((o) => o.id === single[2]);
      if (found) return jsonResponse(200, found);
    }
    return jsonResponse(404, errorBody(`Unrecognized request URL (GET: /v1/${path}).`));
  };

  return {
    fetch,
    calls,
    nonGetCalls,
    data,
    intercept: (h) => {
      hook = h;
    },
  };
}

/** Small builders for synthetic objects in unit tests. */
export const fakeObjects = (prefix: string, object: string, count: number, startCreated = 1_760_000_000) =>
  Array.from({ length: count }, (_, i): JsonObject => ({
    id: `${prefix}_${String(count - i).padStart(4, '0')}`,
    object,
    created: startCreated - i * 3600,
    livemode: false,
  }));
