import { describe, expect, it } from 'vitest';
import { createStripeDataClient } from './client';
import { handleStripeDataEvent, type StripeEventContext } from './events';
import { InMemoryEventLedger, InMemoryRawStore } from '../shared/memory-stores';
import type { JsonObject } from '../shared/types';
import { createFakeStripe } from '../testing/fake-stripe';
import { fakeClock, fakeTestKey } from '../testing/stub-fetch';

const T = 1_763_500_000; // seconds

function ctx(extra: Partial<StripeEventContext> = {}) {
  const rawStore = new InMemoryRawStore();
  const context: StripeEventContext = {
    companyId: 'co_1',
    rawStore,
    eventLedger: new InMemoryEventLedger(),
    syncRunId: 'run_webhook',
    clock: fakeClock((T + 5) * 1000),
    ...extra,
  };
  return { rawStore, context };
}

const event = (
  id: string,
  type: string,
  created: number,
  object: JsonObject,
  account?: string,
): JsonObject => ({
  id,
  object: 'event',
  type,
  created,
  livemode: false,
  ...(account ? { account } : {}),
  data: { object },
});
const sub = (status: string, plan: string): JsonObject => ({
  id: 'sub_1',
  object: 'subscription',
  status,
  plan,
});
const subKey = {
  companyId: 'co_1',
  source: 'stripe' as const,
  objectType: 'subscription',
  sourceId: 'sub_1',
};

describe('handleStripeDataEvent', () => {
  it('stores the object snapshot and keeps the event itself', async () => {
    const { rawStore, context } = ctx();
    const outcome = await handleStripeDataEvent(
      event('evt_1', 'customer.subscription.updated', T, sub('active', 'growth')),
      context,
    );
    expect(outcome).toEqual({
      status: 'applied',
      eventId: 'evt_1',
      objectType: 'subscription',
      sourceId: 'sub_1',
      deleted: false,
      changed: true,
    });
    expect((await rawStore.latest(subKey))?.payload).toEqual(sub('active', 'growth'));
    expect(await rawStore.latest({ ...subKey, objectType: 'event', sourceId: 'evt_1' })).not.toBeNull();
  });

  it('is idempotent: the same event delivered three times is processed once', async () => {
    const { rawStore, context } = ctx();
    const e = event('evt_1', 'customer.subscription.updated', T, sub('active', 'growth'));
    const outcomes = [
      await handleStripeDataEvent(e, context),
      await handleStripeDataEvent(e, context),
      await handleStripeDataEvent(structuredClone(e), context),
    ];
    expect(outcomes.map((o) => o.status)).toEqual(['applied', 'duplicate', 'duplicate']);
    expect(await rawStore.history(subKey)).toHaveLength(1);
    expect(rawStore.all()).toHaveLength(2); // the subscription and the event
  });

  it('is ordering-safe: an older event that arrives late never rolls the object back', async () => {
    const { rawStore, context } = ctx();
    const newer = event('evt_2', 'customer.subscription.updated', T + 60, sub('active', 'scale'));
    const older = event('evt_1', 'customer.subscription.updated', T, sub('active', 'growth'));
    expect((await handleStripeDataEvent(newer, context)).status).toBe('applied');
    expect(await handleStripeDataEvent(older, context)).toEqual({
      status: 'stale',
      eventId: 'evt_1',
      objectType: 'subscription',
      sourceId: 'sub_1',
    });
    expect((await rawStore.latest(subKey))?.payload).toEqual(sub('active', 'scale'));
    expect(await rawStore.history(subKey)).toHaveLength(1);
    // The late event is still remembered, so a redelivery is a duplicate, not stale work.
    expect((await handleStripeDataEvent(older, context)).status).toBe('duplicate');
  });

  it('refuses a snapshot older than a copy read from the list endpoints', async () => {
    const { rawStore, context } = ctx();
    await rawStore.put({
      ...subKey,
      payload: sub('canceled', 'growth'),
      syncRunId: 'run_first_load',
      receivedAt: 't',
      sourceTimestamp: T + 100,
    });
    const outcome = await handleStripeDataEvent(
      event('evt_1', 'customer.subscription.updated', T, sub('active', 'growth')),
      context,
    );
    expect(outcome.status).toBe('stale');
  });

  it('applies events in order, as new versions', async () => {
    const { rawStore, context } = ctx();
    await handleStripeDataEvent(
      event('evt_1', 'customer.subscription.created', T, sub('active', 'growth')),
      context,
    );
    await handleStripeDataEvent(
      event('evt_2', 'customer.subscription.updated', T + 1, sub('active', 'scale')),
      context,
    );
    const cancelled = await handleStripeDataEvent(
      event('evt_3', 'customer.subscription.deleted', T + 2, sub('canceled', 'scale')),
      context,
    );
    // A cancelled subscription is an update, not a deletion: the record still exists at Stripe.
    expect(cancelled).toMatchObject({ status: 'applied', deleted: false });
    expect((await rawStore.history(subKey)).map((r) => r.version)).toEqual([1, 2, 3]);
  });

  it('marks a deleted object and erases nothing', async () => {
    const { rawStore, context } = ctx();
    const customer = { id: 'cus_1', object: 'customer', name: 'Atlas Robotics' };
    await handleStripeDataEvent(event('evt_1', 'customer.created', T, customer), context);
    const gone = await handleStripeDataEvent(
      event('evt_2', 'customer.deleted', T + 1, { id: 'cus_1', object: 'customer', deleted: true }),
      context,
    );
    expect(gone).toMatchObject({ status: 'applied', deleted: true });
    const history = await rawStore.history({ ...subKey, objectType: 'customer', sourceId: 'cus_1' });
    expect(history.map((r) => r.deleted)).toEqual([false, true]);
    expect(history[0]?.payload).toEqual(customer);
  });

  it('refuses an event for another connected account and ignores what it does not store', async () => {
    const { rawStore, context } = ctx({ expectedAccountId: 'acct_mine' });
    const foreign = event('evt_1', 'invoice.paid', T, { id: 'in_1', object: 'invoice' }, 'acct_other');
    expect(await handleStripeDataEvent(foreign, context)).toMatchObject({ status: 'ignored' });
    expect(rawStore.all()).toHaveLength(0);

    const mine = event('evt_2', 'invoice.paid', T, { id: 'in_1', object: 'invoice' }, 'acct_mine');
    expect((await handleStripeDataEvent(mine, context)).status).toBe('applied');
    const unknown = event(
      'evt_3',
      'payment_intent.succeeded',
      T,
      { id: 'pi_1', object: 'payment_intent' },
      'acct_mine',
    );
    expect(await handleStripeDataEvent(unknown, context)).toMatchObject({ status: 'ignored' });
    expect(await handleStripeDataEvent({ hello: 'world' }, context)).toMatchObject({
      status: 'ignored',
      eventId: null,
    });
    expect(await handleStripeDataEvent(null, context)).toMatchObject({ status: 'ignored' });
  });

  it('reports a deauthorization so the caller can mark the connection disconnected', async () => {
    const { context } = ctx();
    const outcome = await handleStripeDataEvent(
      event('evt_1', 'account.application.deauthorized', T, { id: 'ca_1', object: 'application' }),
      context,
    );
    expect(outcome).toEqual({ status: 'deauthorized', eventId: 'evt_1' });
  });

  it('fetches the remaining lines of a long invoice when a client is given', async () => {
    const line = (n: number): JsonObject => ({ id: `il_${n}`, object: 'line_item' });
    const fake = createFakeStripe({ lists: {}, invoiceLines: { in_1: [line(1), line(2), line(3)] } });
    const clock = fakeClock((T + 5) * 1000);
    const client = createStripeDataClient({
      credentials: { kind: 'direct-key', key: fakeTestKey() },
      fetch: fake.fetch,
      clock,
      sleep: async (ms) => clock.advance(ms),
    });
    const { rawStore, context } = ctx({ client, clock });
    const invoice = { id: 'in_1', object: 'invoice', lines: { has_more: true, data: [line(1), line(2)] } };
    await handleStripeDataEvent(event('evt_1', 'invoice.finalized', T, invoice), context);
    const lines = await rawStore.listLatest({
      companyId: 'co_1',
      source: 'stripe',
      objectType: 'invoice_line',
    });
    expect(lines.map((r) => r.sourceId)).toEqual(['in_1/il_3']);
    expect(fake.nonGetCalls).toHaveLength(0);
  });
});
