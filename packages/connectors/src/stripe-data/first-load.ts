import type { CursorKey, CursorStore, ProgressListener, RawStore } from '../shared/stores';
import { arr, bool, isJsonObject, obj, str, type Clock, type JsonObject } from '../shared/types';
import type { StripeDataClient, StripeParams } from './client';
import {
  firstLoadWindowStart,
  INVOICE_LINE_TYPE,
  STRIPE_OBJECTS,
  type StripeObjectSpec,
  type StripeObjectType,
} from './objects';

/**
 * The first load (S6.2): read 24 months of a Stripe account into the raw store.
 *
 * - Every object is stored exactly as received, before anything is cleaned.
 * - **Resumable.** One cursor per object type is saved after each stored page. A run that is killed
 *   and started again continues from the last saved page; objects it stores a second time are no-ops
 *   in the raw store, so nothing is doubled.
 * - Progress is reported per object type.
 * - Pacing and retries live in the client.
 */
export const FIRST_LOAD_JOB = 'first-load';
/** The catch-up's cursor: the newest event time already handled (see `catch-up.ts`). */
export const CATCH_UP_JOB = 'catch-up';
export const EVENTS_STEP = 'events';

export interface StripeLoadContext {
  companyId: string;
  client: StripeDataClient;
  rawStore: RawStore;
  cursorStore: CursorStore;
  /** The `sync_runs` row this load belongs to. */
  syncRunId: string;
  clock: Clock;
  onProgress?: ProgressListener;
  /**
   * Asked after each saved page: true ends this call early, with `done: false`. The next call goes on from
   * there. Each call saves at least one page, so repeated calls always finish.
   */
  outOfTime?: () => boolean;
}

export interface StripeFirstLoadResult {
  /** False when it stopped because its time was up. */
  done: boolean;
  /** Objects read per type in the whole first load, including earlier attempts. */
  counts: Record<string, number>;
  /** Raw versions written by this attempt. */
  inserted: number;
  /** Objects this attempt read that were already stored with the same content. */
  unchanged: number;
  /** Steps that were already finished by an earlier attempt. */
  skipped: StripeObjectType[];
  windowStart: number;
}

const nowIso = (clock: Clock): string => new Date(clock.now()).toISOString();
const nowSeconds = (clock: Clock): number => Math.floor(clock.now() / 1000);

/** Store one page of objects, in one group. Objects without an ID are left out. */
async function storePage(
  ctx: Pick<StripeLoadContext, 'companyId' | 'rawStore' | 'syncRunId' | 'clock'>,
  objectType: string,
  objects: readonly JsonObject[],
  sourceIdOf: (id: string) => string = (id) => id,
): Promise<boolean[]> {
  return ctx.rawStore.putMany(
    objects.flatMap((object) => {
      const id = str(object, 'id');
      if (!id) return [];
      return [
        {
          companyId: ctx.companyId,
          source: 'stripe' as const,
          objectType,
          sourceId: sourceIdOf(id),
          payload: object,
          syncRunId: ctx.syncRunId,
          receivedAt: nowIso(ctx.clock),
          sourceTimestamp: nowSeconds(ctx.clock),
        },
      ];
    }),
  );
}

/** Store an invoice's lines beyond the first embedded page. Returns how many extra lines were stored. */
export async function storeExtraInvoiceLines(
  ctx: Pick<StripeLoadContext, 'companyId' | 'client' | 'rawStore' | 'syncRunId' | 'clock'>,
  invoice: JsonObject,
): Promise<{ lines: number; inserted: number }> {
  const lines = obj(invoice, 'lines');
  const invoiceId = str(invoice, 'id');
  if (!lines || !invoiceId || bool(lines, 'has_more') !== true) return { lines: 0, inserted: 0 };
  let after = str(arr(lines, 'data').filter(isJsonObject).at(-1), 'id');
  let count = 0;
  let inserted = 0;
  for (;;) {
    const page = await ctx.client.listPage(`invoices/${invoiceId}/lines`, {}, after);
    // The invoice ID first, so `listLatest({ sourceIdPrefix: 'in_…/' })` finds an invoice's lines.
    const written = await storePage(ctx, INVOICE_LINE_TYPE, page.data, (lineId) => `${invoiceId}/${lineId}`);
    count += written.length;
    inserted += written.filter(Boolean).length;
    if (!page.hasMore || !page.lastId) break;
    after = page.lastId;
  }
  return { lines: count, inserted };
}

export async function runStripeFirstLoad(
  ctx: StripeLoadContext & {
    /** How many months of history to read. Default 24 (owner's Q16). */
    months?: number;
    /** Tests can read a subset. */
    objects?: readonly StripeObjectSpec[];
  },
): Promise<StripeFirstLoadResult> {
  const objects = ctx.objects ?? STRIPE_OBJECTS;
  const result: StripeFirstLoadResult = {
    done: false,
    counts: {},
    inserted: 0,
    unchanged: 0,
    skipped: [],
    windowStart: firstLoadWindowStart(ctx.clock.now(), ctx.months ?? 24),
  };
  const emit = async (
    step: string,
    index: number,
    status: 'started' | 'progress' | 'done' | 'skipped',
    count: number,
  ) =>
    ctx.onProgress?.({
      companyId: ctx.companyId,
      source: 'stripe',
      job: FIRST_LOAD_JOB,
      step,
      stepIndex: index + 1,
      stepCount: objects.length,
      status,
      count,
      at: nowIso(ctx.clock),
    });

  // Events from this moment on are picked up by the first catch-up, so nothing that changes while the
  // load runs is missed. Saved once: a resumed load keeps the original moment.
  const eventsKey: CursorKey = {
    companyId: ctx.companyId,
    source: 'stripe',
    job: CATCH_UP_JOB,
    step: EVENTS_STEP,
  };
  if (!(await ctx.cursorStore.get(eventsKey)))
    await ctx.cursorStore.set(eventsKey, {
      cursor: String(nowSeconds(ctx.clock)),
      done: false,
      count: 0,
      updatedAt: nowIso(ctx.clock),
    });

  for (const [index, spec] of objects.entries()) {
    const key: CursorKey = {
      companyId: ctx.companyId,
      source: 'stripe',
      job: FIRST_LOAD_JOB,
      step: spec.type,
    };
    const saved = await ctx.cursorStore.get(key);
    if (saved?.done) {
      result.counts[spec.type] = saved.count;
      result.skipped.push(spec.type);
      await emit(spec.type, index, 'skipped', saved.count);
      continue;
    }
    // The window is fixed when the step first starts, so a resume days later reads the same range.
    const windowStart = saved?.meta?.windowStart ? Number(saved.meta.windowStart) : result.windowStart;
    const meta = { windowStart: String(windowStart) };
    const params: StripeParams = {
      ...spec.params,
      ...(spec.windowed ? { 'created[gte]': windowStart } : {}),
    };
    let cursor = saved?.cursor ?? null;
    let count = saved?.count ?? 0;
    await emit(spec.type, index, 'started', count);

    for (;;) {
      const page = await ctx.client.listPage(spec.path, params, cursor);
      for (const isNew of await storePage(ctx, spec.type, page.data)) {
        if (isNew) result.inserted++;
        else result.unchanged++;
      }
      if (spec.type === 'invoice')
        for (const invoice of page.data)
          result.inserted += (await storeExtraInvoiceLines(ctx, invoice)).inserted;
      count += page.data.length;
      const done = !page.hasMore || !page.lastId;
      cursor = page.lastId ?? cursor;
      // Saved only after the whole page is stored: a kill before this line repeats the page, harmlessly.
      await ctx.cursorStore.set(key, { cursor, done, count, meta, updatedAt: nowIso(ctx.clock) });
      result.counts[spec.type] = count;
      if (done) break;
      await emit(spec.type, index, 'progress', count);
      if (ctx.outOfTime?.()) return result;
    }
    await emit(spec.type, index, 'done', count);
    if (index < objects.length - 1 && ctx.outOfTime?.()) return result;
  }
  return { ...result, done: true };
}

/** True when every object type of the first load is finished. */
export async function isStripeFirstLoadComplete(
  cursorStore: CursorStore,
  companyId: string,
  objects: readonly StripeObjectSpec[] = STRIPE_OBJECTS,
): Promise<boolean> {
  for (const spec of objects) {
    const state = await cursorStore.get({
      companyId,
      source: 'stripe',
      job: FIRST_LOAD_JOB,
      step: spec.type,
    });
    if (!state?.done) return false;
  }
  return true;
}
