import type { CursorKey } from '../shared/stores';
import { num, type JsonObject } from '../shared/types';
import { handleStripeDataEvent, type StripeEventOutcome } from './events';
import { CATCH_UP_JOB, EVENTS_STEP, type StripeLoadContext } from './first-load';
import type { EventLedger } from '../shared/stores';

/**
 * The nightly catch-up and "Refresh now" (S6.3.2, S6.3.3): read Stripe's own list of events since the
 * last sync and run each through the same handler the webhook uses. A webhook that never arrived is
 * recovered here; one that did arrive is a `duplicate` and costs nothing.
 *
 * Stripe keeps events for 30 days. If the last sync is older than that, events cannot cover the gap
 * and the result says a full reload is needed.
 */
export const STRIPE_EVENT_RETENTION_SECONDS = 30 * 24 * 3600;
/** Re-read a little before the saved position, so an event created in the same second is never missed. */
const OVERLAP_SECONDS = 60;

export interface StripeCatchUpResult {
  /** `needs-full-reload`: nothing was read; run the first load again (clear its cursors first). */
  status: 'ok' | 'needs-full-reload';
  eventsRead: number;
  applied: number;
  duplicates: number;
  stale: number;
  ignored: number;
  deauthorized: boolean;
  /** Objects that changed, for the mappers: `objectType` → source IDs. */
  changed: Record<string, string[]>;
  /** The position saved for the next run (seconds). */
  nextSince: number;
}

export async function runStripeCatchUp(
  ctx: StripeLoadContext & { eventLedger: EventLedger; expectedAccountId?: string },
): Promise<StripeCatchUpResult> {
  const key: CursorKey = { companyId: ctx.companyId, source: 'stripe', job: CATCH_UP_JOB, step: EVENTS_STEP };
  const saved = await ctx.cursorStore.get(key);
  const now = Math.floor(ctx.clock.now() / 1000);
  const result: StripeCatchUpResult = {
    status: 'ok',
    eventsRead: 0,
    applied: 0,
    duplicates: 0,
    stale: 0,
    ignored: 0,
    deauthorized: false,
    changed: {},
    nextSince: now,
  };
  const since = saved?.cursor ? Number(saved.cursor) : null;
  if (since === null || !Number.isFinite(since) || now - since > STRIPE_EVENT_RETENTION_SECONDS) {
    result.status = 'needs-full-reload';
    result.nextSince = since ?? now;
    return result;
  }

  // Stripe lists events newest first. Read every page, then handle them oldest first.
  const events: JsonObject[] = [];
  let after: string | null = null;
  for (;;) {
    const page = await ctx.client.listPage('events', { 'created[gte]': since - OVERLAP_SECONDS }, after);
    events.push(...page.data);
    if (!page.hasMore || !page.lastId) break;
    after = page.lastId;
  }
  events.sort((a, b) => (num(a, 'created') ?? 0) - (num(b, 'created') ?? 0));

  let newest = since;
  for (const event of events) {
    const outcome: StripeEventOutcome = await handleStripeDataEvent(event, ctx);
    result.eventsRead++;
    newest = Math.max(newest, num(event, 'created') ?? newest);
    if (outcome.status === 'applied') {
      result.applied++;
      if (outcome.changed) (result.changed[outcome.objectType] ??= []).push(outcome.sourceId);
    } else if (outcome.status === 'duplicate') result.duplicates++;
    else if (outcome.status === 'stale') result.stale++;
    else if (outcome.status === 'deauthorized') result.deauthorized = true;
    else result.ignored++;
  }
  result.nextSince = newest;
  // Saved only after every event was handled: a failure part-way repeats the run, harmlessly.
  await ctx.cursorStore.set(key, {
    cursor: String(newest),
    done: false,
    count: (saved?.count ?? 0) + result.applied,
    updatedAt: new Date(ctx.clock.now()).toISOString(),
  });
  return result;
}
