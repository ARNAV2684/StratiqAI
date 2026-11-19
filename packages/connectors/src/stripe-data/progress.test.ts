import { describe, expect, it } from 'vitest';
import { createStripeDataClient } from './client';
import { FIRST_LOAD_JOB, runStripeFirstLoad } from './first-load';
import { STRIPE_OBJECTS } from './objects';
import { InMemoryCursorStore, InMemoryRawStore } from '../shared/memory-stores';
import { fanOutProgress, progressSnapshot } from '../shared/progress';
import type { ProgressEvent } from '../shared/stores';
import { createFakeStripe, fakeObjects } from '../testing/fake-stripe';
import { fakeClock, fakeTestKey } from '../testing/stub-fetch';

const order = STRIPE_OBJECTS.map((o) => o.type);

function setup() {
  const fake = createFakeStripe({
    lists: {
      ...Object.fromEntries(STRIPE_OBJECTS.map((o) => [o.path, []])),
      customers: fakeObjects('cus', 'customer', 5),
      charges: fakeObjects('ch', 'charge', 3),
    },
  });
  const clock = fakeClock(Date.UTC(2026, 10, 19));
  const stores = { rawStore: new InMemoryRawStore(), cursorStore: new InMemoryCursorStore() };
  const run = (onProgress: (e: ProgressEvent) => void | Promise<void>) =>
    runStripeFirstLoad({
      companyId: 'co_1',
      client: createStripeDataClient({
        credentials: { kind: 'direct-key', key: fakeTestKey() },
        fetch: (url, init) => fake.fetch(url.replace('limit=100', 'limit=2'), init),
        clock,
        sleep: async (ms) => clock.advance(ms),
        maxRetries: 0,
      }),
      ...stores,
      syncRunId: 'run_1',
      clock,
      onProgress,
    });
  return { fake, run };
}

describe('first-load progress events', () => {
  it('reports each object type: started, after every page, done', async () => {
    const events: ProgressEvent[] = [];
    await setup().run((e) => void events.push(e));

    const customers = events.filter((e) => e.step === 'customer');
    expect(customers.map((e) => [e.status, e.count])).toEqual([
      ['started', 0],
      ['progress', 2],
      ['progress', 4],
      ['done', 5],
    ]);
    expect(customers[0]).toMatchObject({
      companyId: 'co_1',
      source: 'stripe',
      job: FIRST_LOAD_JOB,
      stepIndex: 1,
      stepCount: 12,
    });
    // Every object type reports, in the order it is read, even when it holds nothing.
    expect([...new Set(events.map((e) => e.step))]).toEqual(order);
    expect(events.filter((e) => e.status === 'done')).toHaveLength(12);
  });

  it('folds into a snapshot the "reading your books" screen can show', async () => {
    const events: ProgressEvent[] = [];
    await setup().run((e) => void events.push(e));

    expect(progressSnapshot(FIRST_LOAD_JOB, order, [])).toMatchObject({
      fraction: 0,
      current: null,
      finished: false,
    });

    const midway = events.slice(
      0,
      events.findIndex((e) => e.step === 'charge' && e.status === 'progress') + 1,
    );
    const snapshot = progressSnapshot(FIRST_LOAD_JOB, order, midway);
    expect(snapshot).toMatchObject({
      current: 'charge',
      stepsDone: 6,
      stepCount: 12,
      fraction: 0.5,
      finished: false,
    });
    expect(snapshot.steps.find((s) => s.step === 'customer')).toEqual({
      step: 'customer',
      status: 'done',
      count: 5,
    });
    expect(snapshot.steps.find((s) => s.step === 'refund')?.status).toBe('waiting');

    expect(progressSnapshot(FIRST_LOAD_JOB, order, events)).toMatchObject({
      fraction: 1,
      finished: true,
      current: null,
      totalCount: 8,
    });
  });

  it('reports finished steps as skipped on a resume, and a failing listener never stops the load', async () => {
    const t = setup();
    await t.run(() => {});
    const events: ProgressEvent[] = [];
    const result = await t.run(
      fanOutProgress(
        () => {
          throw new Error('the realtime channel is down');
        },
        (e) => void events.push(e),
        undefined,
      ),
    );
    expect(result.skipped).toHaveLength(12);
    expect(events.every((e) => e.status === 'skipped')).toBe(true);
    expect(progressSnapshot(FIRST_LOAD_JOB, order, events).finished).toBe(true);
  });
});
