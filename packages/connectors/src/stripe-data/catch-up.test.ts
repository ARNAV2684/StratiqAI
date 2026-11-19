import { describe, expect, it } from 'vitest';
import { runStripeCatchUp } from './catch-up';
import { createStripeDataClient } from './client';
import { handleStripeDataEvent } from './events';
import { CATCH_UP_JOB, EVENTS_STEP, runStripeFirstLoad } from './first-load';
import { STRIPE_OBJECTS } from './objects';
import { InMemoryCursorStore, InMemoryEventLedger, InMemoryRawStore } from '../shared/memory-stores';
import type { JsonObject } from '../shared/types';
import { createFakeStripe } from '../testing/fake-stripe';
import { fakeClock, fakeTestKey } from '../testing/stub-fetch';

const START = Date.UTC(2026, 10, 19, 2); // the night of the first load
const startSeconds = START / 1000;
const companyId = 'co_1';

const sub = (status: string, plan: string): JsonObject => ({
  id: 'sub_1',
  object: 'subscription',
  status,
  plan,
  created: startSeconds - 9999,
});
const event = (id: string, type: string, created: number, object: JsonObject): JsonObject => ({
  id,
  object: 'event',
  type,
  created,
  data: { object },
});

function setup() {
  const fake = createFakeStripe({
    lists: {
      ...Object.fromEntries(STRIPE_OBJECTS.map((o) => [o.path, [] as JsonObject[]])),
      subscriptions: [sub('active', 'growth')],
      events: [],
    },
  });
  const clock = fakeClock(START);
  const ctx = {
    companyId,
    client: createStripeDataClient({
      credentials: { kind: 'direct-key' as const, key: fakeTestKey() },
      fetch: (url: string, init?: Parameters<typeof fake.fetch>[1]) =>
        fake.fetch(url.replace('limit=100', 'limit=2'), init),
      clock,
      sleep: async (ms: number) => clock.advance(ms),
      maxRetries: 0,
    }),
    rawStore: new InMemoryRawStore(),
    cursorStore: new InMemoryCursorStore(),
    eventLedger: new InMemoryEventLedger(),
    syncRunId: 'run_1',
    clock,
  };
  /** Newest first, as Stripe lists them. */
  const publish = (...events: JsonObject[]) => fake.data.lists.events?.unshift(...[...events].reverse());
  const latestSub = async () =>
    (
      await ctx.rawStore.latest({
        companyId,
        source: 'stripe',
        objectType: 'subscription',
        sourceId: 'sub_1',
      })
    )?.payload;
  return { fake, clock, ctx, publish, latestSub };
}

describe('Stripe catch-up from the events list', () => {
  it('recovers events whose webhooks never arrived, oldest first', async () => {
    const t = setup();
    await runStripeFirstLoad(t.ctx);
    expect(await t.latestSub()).toEqual(sub('active', 'growth'));

    // The next day, three changes happened and no webhook was delivered.
    t.clock.advance(24 * 3600 * 1000);
    t.publish(
      event('evt_1', 'customer.subscription.updated', startSeconds + 100, sub('active', 'scale')),
      event('evt_2', 'customer.created', startSeconds + 200, { id: 'cus_9', object: 'customer' }),
      event('evt_3', 'customer.subscription.deleted', startSeconds + 300, sub('canceled', 'scale')),
    );
    const result = await runStripeCatchUp({ ...t.ctx, syncRunId: 'run_2' });

    expect(result).toMatchObject({
      status: 'ok',
      eventsRead: 3,
      applied: 3,
      duplicates: 0,
      changed: { subscription: ['sub_1', 'sub_1'], customer: ['cus_9'] },
      nextSince: startSeconds + 300,
    });
    // Three events over two pages, applied in time order: the cancellation is the final state.
    expect(await t.latestSub()).toEqual(sub('canceled', 'scale'));
    expect(t.fake.nonGetCalls).toHaveLength(0);
  });

  it('skips events the webhook already delivered, and a second run reads nothing new', async () => {
    const t = setup();
    await runStripeFirstLoad(t.ctx);
    t.clock.advance(3600 * 1000);
    const delivered = event(
      'evt_1',
      'customer.subscription.updated',
      startSeconds + 100,
      sub('active', 'scale'),
    );
    const missed = event(
      'evt_2',
      'customer.subscription.updated',
      startSeconds + 200,
      sub('past_due', 'scale'),
    );
    t.publish(delivered, missed);
    await handleStripeDataEvent(delivered, { ...t.ctx, syncRunId: 'run_webhook' });

    const first = await runStripeCatchUp(t.ctx);
    expect(first).toMatchObject({ eventsRead: 2, applied: 1, duplicates: 1 });
    expect(await t.latestSub()).toEqual(sub('past_due', 'scale'));

    const versions = t.ctx.rawStore.all().length;
    const second = await runStripeCatchUp(t.ctx);
    expect(second).toMatchObject({ applied: 0, changed: {} });
    expect(t.ctx.rawStore.all()).toHaveLength(versions);
  });

  it('starts from the moment the first load began, so changes made during the load are not lost', async () => {
    const t = setup();
    await runStripeFirstLoad(t.ctx);
    const cursor = await t.ctx.cursorStore.get({
      companyId,
      source: 'stripe',
      job: CATCH_UP_JOB,
      step: EVENTS_STEP,
    });
    expect(cursor?.cursor).toBe(String(startSeconds));

    t.clock.advance(3600 * 1000);
    await runStripeCatchUp(t.ctx);
    const call = t.fake.calls.find((c) => c.url.includes('/v1/events'));
    expect(call?.url).toContain(`created%5Bgte%5D=${startSeconds - 60}`);
  });

  it('asks for a full reload when the last sync is older than Stripe keeps events, or never happened', async () => {
    const t = setup();
    expect(await runStripeCatchUp(t.ctx)).toMatchObject({ status: 'needs-full-reload', eventsRead: 0 });

    await runStripeFirstLoad(t.ctx);
    t.clock.advance(31 * 24 * 3600 * 1000);
    const before = t.fake.calls.length;
    expect(await runStripeCatchUp(t.ctx)).toMatchObject({ status: 'needs-full-reload' });
    expect(t.fake.calls.length).toBe(before);
  });

  it('does not move its position when it fails part-way', async () => {
    const t = setup();
    await runStripeFirstLoad(t.ctx);
    t.clock.advance(3600 * 1000);
    t.publish(
      event('evt_1', 'customer.created', startSeconds + 10, { id: 'cus_1', object: 'customer' }),
      event('evt_2', 'customer.created', startSeconds + 20, { id: 'cus_2', object: 'customer' }),
      event('evt_3', 'customer.created', startSeconds + 30, { id: 'cus_3', object: 'customer' }),
    );
    const n = t.fake.calls.length;
    t.fake.intercept((_c, i) => {
      if (i === n + 2) throw new Error('killed');
      return null;
    });
    await expect(runStripeCatchUp(t.ctx)).rejects.toThrow('killed');
    t.fake.intercept(null);
    const result = await runStripeCatchUp(t.ctx);
    expect(result).toMatchObject({ eventsRead: 3, applied: 3 });
  });
});
