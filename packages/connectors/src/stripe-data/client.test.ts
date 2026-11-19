import { describe, expect, it } from 'vitest';
import { createStripeDataClient, STRIPE_DATA_API_VERSION, StripeApiError } from './client';
import { createFakeStripe, fakeObjects } from '../testing/fake-stripe';
import { fakeClock, fakeLiveKey, fakeTestKey, jsonResponse, stubFetch } from '../testing/stub-fetch';

const credentials = { kind: 'direct-key' as const, key: fakeTestKey('rk') };

function harness() {
  const clock = fakeClock(1_000_000);
  const sleeps: number[] = [];
  const sleep = async (ms: number) => {
    sleeps.push(ms);
    clock.advance(ms);
  };
  return { clock, sleep, sleeps };
}

describe('Stripe data client: the read-only guards', () => {
  it('throws on every method but GET, before anything is sent', async () => {
    const { fetch, calls } = stubFetch(() => jsonResponse(200, {}));
    const client = createStripeDataClient({ credentials, fetch });
    for (const method of ['POST', 'DELETE', 'PUT', 'PATCH', 'post'])
      await expect(client.request(method, 'customers')).rejects.toThrow(/read-only/);
    expect(calls).toHaveLength(0);
  });

  it('throws on a live key, a publishable key and an empty key, without echoing the key', () => {
    const { fetch } = stubFetch(() => jsonResponse(200, {}));
    for (const key of [fakeLiveKey(), `pk_test_${'x'.repeat(24)}`, '']) {
      let message = '';
      try {
        createStripeDataClient({ credentials: { kind: 'direct-key', key }, fetch });
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message).toMatch(/not a test-mode key/);
      if (key) expect(message).not.toContain(key);
    }
    expect(() =>
      createStripeDataClient({
        credentials: { kind: 'connect', platformKey: fakeLiveKey(), accountId: 'acct_1AbC' },
        fetch,
      }),
    ).toThrow(/not a test-mode key/);
  });

  it('sends GET with the bearer key, and the Stripe-Account header for a connected account', async () => {
    const { fetch, calls } = stubFetch(() =>
      jsonResponse(200, { object: 'list', data: [], has_more: false }),
    );
    const client = createStripeDataClient({
      credentials: { kind: 'connect', platformKey: fakeTestKey(), accountId: 'acct_1AbC' },
      fetch,
      apiVersion: '2025-01-27.acacia',
    });
    await client.listPage('subscriptions', { status: 'all', expand: ['data.customer'] }, 'sub_9');
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.url).toBe(
      'https://api.stripe.com/v1/subscriptions?limit=100&status=all&expand%5B%5D=data.customer&starting_after=sub_9',
    );
    expect(calls[0]?.headers).toEqual({
      Authorization: `Bearer ${fakeTestKey()}`,
      'Stripe-Account': 'acct_1AbC',
      'Stripe-Version': '2025-01-27.acacia',
    });
    expect(calls[0]?.body).toBeUndefined();
  });

  it('pins the Stripe API version by default (ST5)', async () => {
    const { fetch, calls } = stubFetch(() =>
      jsonResponse(200, { object: 'list', data: [], has_more: false }),
    );
    const client = createStripeDataClient({
      credentials: { kind: 'connect', platformKey: fakeTestKey(), accountId: 'acct_1AbC' },
      fetch,
    });
    await client.listPage('customers');
    expect(calls[0]?.headers?.['Stripe-Version']).toBe(STRIPE_DATA_API_VERSION);
  });
});

describe('Stripe data client: paging, retries and pacing', () => {
  it('pages through a list', async () => {
    const fake = createFakeStripe({ lists: { customers: fakeObjects('cus', 'customer', 5) } });
    const client = createStripeDataClient({ credentials, fetch: fake.fetch, ...harness() });
    const first = await client.listPage('customers', { limit: 2 });
    expect(first).toMatchObject({ hasMore: true, lastId: 'cus_0004' });
    const second = await client.listPage('customers', { limit: 2 }, first.lastId);
    expect(second.data.map((c) => c.id)).toEqual(['cus_0003', 'cus_0002']);
    const third = await client.listPage('customers', { limit: 2 }, second.lastId);
    expect(third).toMatchObject({ hasMore: false, lastId: 'cus_0001' });
  });

  it('retries a 429 after the Retry-After wait, then succeeds', async () => {
    const h = harness();
    let n = 0;
    const { fetch } = stubFetch(() =>
      ++n === 1
        ? jsonResponse(429, { error: { type: 'rate_limit_error' } }, { 'Retry-After': '2' })
        : jsonResponse(200, { id: 'acct_x' }),
    );
    const client = createStripeDataClient({ credentials, fetch, ...h });
    expect(await client.get('account')).toEqual({ id: 'acct_x' });
    expect(h.sleeps).toContain(2000);
    expect(client.requestCount).toBe(2);
  });

  it('backs off exponentially on 5xx and network errors, then gives up with a typed error', async () => {
    const h = harness();
    let n = 0;
    const { fetch } = stubFetch(() => {
      n++;
      if (n === 2) throw new Error('socket hang up');
      return jsonResponse(
        503,
        { error: { message: 'Service unavailable', type: 'api_error' } },
        { 'Request-Id': 'req_1' },
      );
    });
    const client = createStripeDataClient({
      credentials,
      fetch,
      ...h,
      maxRetries: 3,
      baseDelayMs: 100,
      random: () => 1,
      requestsPerSecond: 1_000_000,
    });
    const error = await client.get('charges').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StripeApiError);
    expect(error).toMatchObject({ status: 503, type: 'api_error', requestId: 'req_1', isAuthFailure: false });
    expect((error as Error).message).not.toContain(credentials.key);
    expect(n).toBe(4);
    expect(h.sleeps.filter((ms) => ms >= 100)).toEqual([100, 200, 400]);
  });

  it('does not retry a 4xx and marks 401 as a broken connection', async () => {
    const { fetch, calls } = stubFetch(() =>
      jsonResponse(401, { error: { message: 'Invalid API Key provided', type: 'invalid_request_error' } }),
    );
    const client = createStripeDataClient({ credentials, fetch, ...harness() });
    const error = await client.get('customers').catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 401, isAuthFailure: true });
    expect(calls).toHaveLength(1);
  });

  it('stays under the configured request rate', async () => {
    const h = harness();
    const { fetch } = stubFetch(() => jsonResponse(200, {}));
    const client = createStripeDataClient({ credentials, fetch, ...h, requestsPerSecond: 10 });
    const started = h.clock.now();
    for (let i = 0; i < 21; i++) await client.get('balance');
    // 21 requests at 10 a second need at least 2 seconds of (fake) time.
    expect(h.clock.now() - started).toBeGreaterThanOrEqual(2000);
    expect(h.sleeps.every((ms) => ms <= 100)).toBe(true);
  });
});
