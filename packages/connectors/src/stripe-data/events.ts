import type { EventLedger, RawStore } from '../shared/stores';
import { isJsonObject, num, obj, str, type Clock, type JsonObject } from '../shared/types';
import type { StripeDataClient } from './client';
import { storeExtraInvoiceLines } from './first-load';
import { EVENT_TYPE, isStripeObjectType, type StripeObjectType } from './objects';

/**
 * Handling one Stripe event about a client's own account (S6.3.1). The HTTP route
 * (`/api/webhooks/stripe-data`) checks the signature with `verifyStripeDataSignature` and then calls
 * `handleStripeDataEvent`. The nightly catch-up calls the same function for every event it lists.
 *
 * - **Idempotent by event ID.** An event that was already handled is a no-op (`duplicate`).
 * - **Ordering-safe.** An event carries a snapshot of the object. If we already hold a newer copy of
 *   that object (a later event, or a list read after the event was created), the snapshot is `stale`
 *   and is not stored as the object. So events arriving out of order can never roll an object back.
 * - The event itself is always kept as a raw record, for audit.
 */
export interface StripeEventContext {
  companyId: string;
  rawStore: RawStore;
  eventLedger: EventLedger;
  /** The `sync_runs` row this belongs to (a webhook run or the nightly catch-up). */
  syncRunId: string;
  clock: Clock;
  /** Given: lines beyond the first page of an invoice are fetched. Without it they wait for the nightly run. */
  client?: StripeDataClient;
  /**
   * For one-click connections: the connected account this company is linked to. An event for any
   * other account is refused, so one company can never receive another's data.
   */
  expectedAccountId?: string;
}

export type StripeEventOutcome =
  | {
      status: 'applied';
      eventId: string;
      objectType: StripeObjectType;
      sourceId: string;
      /** The source says the object no longer exists. The raw record is marked, never erased. */
      deleted: boolean;
      /** False when the stored copy already had this exact content. */
      changed: boolean;
    }
  | { status: 'duplicate'; eventId: string }
  | { status: 'stale'; eventId: string; objectType: StripeObjectType; sourceId: string }
  /** The founder removed our access in Stripe: the caller marks the connection disconnected. */
  | { status: 'deauthorized'; eventId: string }
  | { status: 'ignored'; eventId: string | null; reason: string };

/** `customer.subscription.deleted` means "cancelled": the subscription still exists, with a new status. */
const isDeletion = (type: string, objectType: StripeObjectType, object: JsonObject): boolean =>
  object.deleted === true || (type.endsWith('.deleted') && objectType !== 'subscription');

export async function handleStripeDataEvent(
  event: unknown,
  ctx: StripeEventContext,
): Promise<StripeEventOutcome> {
  const eventId = str(event, 'id');
  const type = str(event, 'type');
  const created = num(event, 'created');
  if (!isJsonObject(event) || !eventId || !type || created === null || str(event, 'object') !== 'event')
    return { status: 'ignored', eventId, reason: 'not a Stripe event' };
  if (ctx.expectedAccountId !== undefined && str(event, 'account') !== ctx.expectedAccountId)
    return { status: 'ignored', eventId, reason: 'the event belongs to another Stripe account' };
  if (await ctx.eventLedger.has('stripe', eventId)) return { status: 'duplicate', eventId };

  const receivedAt = new Date(ctx.clock.now()).toISOString();
  const base = { companyId: ctx.companyId, source: 'stripe' as const, syncRunId: ctx.syncRunId, receivedAt };
  await ctx.rawStore.put({
    ...base,
    objectType: EVENT_TYPE,
    sourceId: eventId,
    payload: event,
    sourceTimestamp: created,
  });

  let outcome: StripeEventOutcome;
  const object = obj(obj(event, 'data'), 'object');
  const objectType = str(object, 'object');
  const sourceId = str(object, 'id');
  if (type === 'account.application.deauthorized') {
    outcome = { status: 'deauthorized', eventId };
  } else if (!object || !objectType || !sourceId || !isStripeObjectType(objectType)) {
    outcome = { status: 'ignored', eventId, reason: `events of type ${type} carry nothing we store` };
  } else {
    const key = { companyId: ctx.companyId, source: 'stripe' as const, objectType, sourceId };
    const held = await ctx.rawStore.latest(key);
    if (held && held.sourceTimestamp > created) {
      outcome = { status: 'stale', eventId, objectType, sourceId };
    } else {
      const deleted = isDeletion(type, objectType, object);
      const put = await ctx.rawStore.put({
        ...base,
        ...key,
        payload: object,
        sourceTimestamp: created,
        deleted,
      });
      if (objectType === 'invoice' && !deleted && ctx.client)
        await storeExtraInvoiceLines({ ...ctx, client: ctx.client }, object);
      outcome = { status: 'applied', eventId, objectType, sourceId, deleted, changed: put.inserted };
    }
  }
  // Recorded last: if anything above failed, Stripe's retry (or the nightly catch-up) runs it again,
  // and the raw store makes the repeat harmless.
  await ctx.eventLedger.record('stripe', eventId, receivedAt);
  return outcome;
}
