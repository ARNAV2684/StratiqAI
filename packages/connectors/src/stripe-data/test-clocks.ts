import type { RawStore } from '../shared/stores';
import { str, type Clock, type JsonObject } from '../shared/types';
import type { StripeDataClient, StripeParams } from './client';
import { storeExtraInvoiceLines } from './first-load';

/**
 * Test-clock pass: read what lives on Stripe test clocks in a sandbox.
 *
 * Stripe leaves objects that belong to a test clock out of its plain list endpoints: `GET /v1/customers`,
 * `/v1/subscriptions`, `/v1/invoices` and the rest return them only when asked by clock or by customer
 * (docs.stripe.com/billing/testing/test-clocks/api-advanced-usage, "Test clock objects omitted in list
 * all results"). The first load and the catch-up therefore never see a sandbox's simulated history.
 *
 * This pass lists the test clocks, then reads each clock's customers and subscriptions, and each of
 * those customers' invoices and charges, plus each charge's balance transaction. Everything goes into
 * the raw store exactly as received, like the first load; storing the same object twice is a no-op.
 * It runs after the first load or the catch-up on every sync, so a clock that moved forward is read
 * again. Test clocks exist only in test mode; a live account has none and the pass reads nothing.
 *
 * Read only: GET requests through the same client.
 */
export interface StripeTestClockContext {
  companyId: string;
  client: StripeDataClient;
  rawStore: RawStore;
  syncRunId: string;
  clock: Clock;
}

export interface StripeTestClockResult {
  clocks: number;
  /** Objects read per type. */
  counts: Record<string, number>;
  /** Raw versions written (new or changed). */
  inserted: number;
}

async function* listAll(
  client: StripeDataClient,
  path: string,
  params: StripeParams,
): AsyncGenerator<JsonObject> {
  let after: string | null = null;
  for (;;) {
    const page = await client.listPage(path, params, after);
    for (const object of page.data) yield object;
    if (!page.hasMore || !page.lastId) return;
    after = page.lastId;
  }
}

export async function runStripeTestClockPass(ctx: StripeTestClockContext): Promise<StripeTestClockResult> {
  const result: StripeTestClockResult = { clocks: 0, counts: {}, inserted: 0 };
  const receivedAt = new Date(ctx.clock.now()).toISOString();
  const sourceTimestamp = Math.floor(ctx.clock.now() / 1000);

  const store = async (objectType: string, object: JsonObject): Promise<void> => {
    const id = str(object, 'id');
    if (!id) return;
    const put = await ctx.rawStore.put({
      companyId: ctx.companyId,
      source: 'stripe',
      objectType,
      sourceId: id,
      payload: object,
      syncRunId: ctx.syncRunId,
      receivedAt,
      sourceTimestamp,
    });
    result.counts[objectType] = (result.counts[objectType] ?? 0) + 1;
    if (put.inserted) result.inserted++;
  };

  const clockIds: string[] = [];
  for await (const testClock of listAll(ctx.client, 'test_helpers/test_clocks', {})) {
    const id = str(testClock, 'id');
    if (id) clockIds.push(id);
  }
  result.clocks = clockIds.length;

  for (const clockId of clockIds) {
    const customerIds: string[] = [];
    for await (const customer of listAll(ctx.client, 'customers', { test_clock: clockId })) {
      await store('customer', customer);
      const id = str(customer, 'id');
      if (id) customerIds.push(id);
    }
    // Same parameters as the first load's subscriptions: cancelled ones too, discounts expanded.
    for await (const subscription of listAll(ctx.client, 'subscriptions', {
      test_clock: clockId,
      status: 'all',
      expand: ['data.discounts'],
    }))
      await store('subscription', subscription);

    for (const customer of customerIds) {
      for await (const invoice of listAll(ctx.client, 'invoices', { customer })) {
        await store('invoice', invoice);
        result.inserted += (await storeExtraInvoiceLines(ctx, invoice)).inserted;
      }
      for await (const charge of listAll(ctx.client, 'charges', { customer })) {
        await store('charge', charge);
        const txn = str(charge, 'balance_transaction');
        if (txn) await store('balance_transaction', await ctx.client.get(`balance_transactions/${txn}`));
      }
    }
  }
  return result;
}
