import type { CursorKey } from '../shared/stores';
import { arr, isJsonObject, obj, str } from '../shared/types';
import {
  pullMonthlyReport,
  QB_CDC_JOB,
  QB_CDC_STEP,
  QB_FULL_RECHECK_JOB,
  QB_LIST_ENTITIES,
  QB_REPORTS,
  QB_TRANSACTION_ENTITIES,
  storedWindow,
  type QuickBooksLoadContext,
  type QuickBooksReportName,
} from './first-load';
import { addMonths, isMonth, monthOf, monthOfMs, monthsBetween, type Month } from './money';

/**
 * Keeping QuickBooks fresh (S7.3).
 *
 * - **The change feed (CDC), nightly and on "Refresh now".** Intuit lists every record changed since
 *   a moment, deletions included. Each is stored raw (a deletion as a marked version; nothing erased).
 * - **Any change in a month re-pulls that month's reports** (owner's Q5: "the change feed tells us
 *   which periods to pull again"). An edit that moves a transaction to another month re-pulls both.
 * - **The current and the previous month, every night and on "Refresh now".** The feed can't report every
 *   kind of transaction: payroll and credit card payments are missing from it. Those two months are read
 *   again whatever it says, so they show after the next sync. One dated further back waits for the
 *   monthly re-check. A sync that Intuit's webhook started skips this: it can run every two minutes.
 * - **A monthly full re-check** pulls every month again, to catch anything the feed missed.
 *
 * The ledger report has no stable row IDs, so a re-pulled month replaces that month's lines as a
 * whole (see `ledger.ts`); it is never merged row by row.
 */
export const CDC_ENTITIES: readonly string[] = [...QB_LIST_ENTITIES, ...QB_TRANSACTION_ENTITIES];
/** Intuit's change feed looks back 30 days at most. */
export const CDC_MAX_LOOKBACK_MS = 30 * 24 * 3600_000;
/** Intuit returns at most 1,000 records per entity; at that size something may have been cut off. */
export const CDC_MAX_PER_ENTITY = 1000;
/** Re-read a little before the saved moment, so a change in the same second is never missed. */
const OVERLAP_MS = 60_000;

export interface ChangeFeedResult {
  /** `needs-full-recheck`: the gap is too long or the feed was cut off; run the full re-check. */
  status: 'ok' | 'needs-full-recheck';
  /** Changed or created records per entity. */
  changed: Record<string, string[]>;
  /** Deleted records per entity. */
  deleted: Record<string, string[]>;
  /** Months whose reports were pulled again, oldest first. */
  monthsRepulled: Month[];
  /** Reports whose content really changed, for the mappers. */
  reportsChanged: { report: QuickBooksReportName; month: Month }[];
  /** The moment saved for the next run. */
  nextSince: string;
}

const txnMonth = (payload: unknown): Month | null => {
  const date = str(payload, 'TxnDate');
  return date && isMonth(monthOf(date)) ? monthOf(date) : null;
};

/** Pull the three reports again for the given months. */
export async function repullMonths(
  ctx: QuickBooksLoadContext,
  months: readonly Month[],
): Promise<{ report: QuickBooksReportName; month: Month }[]> {
  const changed: { report: QuickBooksReportName; month: Month }[] = [];
  for (const month of [...new Set(months)].sort()) {
    for (const report of QB_REPORTS) {
      if ((await pullMonthlyReport(ctx, report, month)).changed) changed.push({ report, month });
    }
  }
  return changed;
}

export interface ChangeFeedOptions {
  /** Pull the current and the previous month again even when the feed reports nothing in them. */
  alwaysRecent?: boolean;
}

export async function runQuickBooksChangeFeed(
  ctx: QuickBooksLoadContext,
  { alwaysRecent = false }: ChangeFeedOptions = {},
): Promise<ChangeFeedResult> {
  const key: CursorKey = {
    companyId: ctx.companyId,
    source: 'quickbooks',
    job: QB_CDC_JOB,
    step: QB_CDC_STEP,
  };
  const saved = await ctx.cursorStore.get(key);
  const startedAt = ctx.clock.now();
  const startedIso = new Date(startedAt).toISOString();
  const result: ChangeFeedResult = {
    status: 'ok',
    changed: {},
    deleted: {},
    monthsRepulled: [],
    reportsChanged: [],
    nextSince: saved?.cursor ?? startedIso,
  };
  const sinceMs = saved?.cursor ? Date.parse(saved.cursor) : NaN;
  if (!Number.isFinite(sinceMs) || startedAt - sinceMs > CDC_MAX_LOOKBACK_MS) {
    result.status = 'needs-full-recheck';
    return result;
  }

  const response = await ctx.client.cdc(CDC_ENTITIES, new Date(sinceMs - OVERLAP_MS).toISOString());
  const window = await storedWindow(ctx.cursorStore, ctx.companyId);
  const thisMonth = monthOfMs(startedAt);
  // New months since the first load are part of the history too.
  const lastStored = window.at(-1);
  const allMonths = lastStored ? monthsBetween(window[0] ?? lastStored, thisMonth) : [thisMonth];
  const affected = new Set<Month>(alwaysRecent ? [addMonths(thisMonth, -1), thisMonth] : []);
  let everyMonth = false;
  let truncated = false;

  for (const cdc of arr(response, 'CDCResponse')) {
    for (const group of arr(cdc, 'QueryResponse')) {
      if (!isJsonObject(group)) continue;
      for (const entity of CDC_ENTITIES) {
        const rows = arr(group, entity).filter(isJsonObject);
        if (rows.length >= CDC_MAX_PER_ENTITY) truncated = true;
        for (const row of rows) {
          const id = str(row, 'Id');
          if (!id) continue;
          const isDeleted = str(row, 'status') === 'Deleted';
          const rawKey = {
            companyId: ctx.companyId,
            source: 'quickbooks' as const,
            objectType: entity,
            sourceId: id,
          };
          const before = await ctx.rawStore.latest(rawKey);
          const put = await ctx.rawStore.put({
            ...rawKey,
            payload: row,
            syncRunId: ctx.syncRunId,
            receivedAt: startedIso,
            sourceTimestamp: Math.floor(startedAt / 1000),
            deleted: isDeleted,
          });
          if (!put.inserted) continue; // the overlap re-read something we already hold
          ((isDeleted ? result.deleted : result.changed)[entity] ??= []).push(id);

          if ((QB_TRANSACTION_ENTITIES as readonly string[]).includes(entity)) {
            // Both the month it is in now and the month it was in before the edit.
            const months = [
              isDeleted ? null : txnMonth(row),
              before && !before.deleted ? txnMonth(before.payload) : null,
            ];
            const known = months.filter((m): m is Month => m !== null);
            for (const m of known) affected.add(m);
            // A deleted record we never saw: we cannot tell its month, so every month is pulled again.
            if (known.length === 0) everyMonth = true;
          } else if (entity === 'Account') {
            // A renamed, re-typed or merged account changes how every month reads.
            everyMonth = true;
          }
        }
      }
    }
  }

  if (truncated) {
    result.status = 'needs-full-recheck';
    return result;
  }
  const months = everyMonth ? allMonths : [...affected].filter((m) => allMonths.includes(m)).sort();
  result.reportsChanged = await repullMonths(ctx, months);
  result.monthsRepulled = [...months].sort();
  result.nextSince = str(obj(response, 'CDCResponse'), 'time') ?? str(response, 'time') ?? startedIso;
  // Intuit's own clock is the safest "since" for next time; fall back to when this run began.
  if (!Number.isFinite(Date.parse(result.nextSince))) result.nextSince = startedIso;
  await ctx.cursorStore.set(key, {
    cursor: result.nextSince,
    done: false,
    count:
      (saved?.count ?? 0) +
      Object.values(result.changed).flat().length +
      Object.values(result.deleted).flat().length,
    updatedAt: startedIso,
  });
  return result;
}

// --- the monthly full re-check (S7.3.4) -----------------------------------------------------------

/** True when a full re-check is due: none has run in this calendar month. */
export function isFullRecheckDue(lastFullRecheckIso: string | null, nowMs: number): boolean {
  if (!lastFullRecheckIso) return true;
  const last = Date.parse(lastFullRecheckIso);
  return !Number.isFinite(last) || monthOfMs(last) < monthOfMs(nowMs);
}

export interface FullRecheckResult {
  /** False when it stopped because its time was up; the next call goes on from the saved month. */
  done: boolean;
  months: Month[];
  reportsChanged: { report: QuickBooksReportName; month: Month }[];
  /** True when every month was pulled. False only when this call resumed and finished an earlier one. */
  resumed: boolean;
}

/**
 * Pull all 24 months (plus any since) again. Resumable: the cursor is the last month finished. When
 * it completes, the cursor is marked done with the time it started (the planner reads it to know the
 * re-check is not due again until next month, lesson E32), the next run starts from the beginning,
 * and the change feed's position moves to now.
 */
export async function runQuickBooksFullRecheck(
  ctx: QuickBooksLoadContext & { months?: number },
): Promise<FullRecheckResult> {
  const key: CursorKey = {
    companyId: ctx.companyId,
    source: 'quickbooks',
    job: QB_FULL_RECHECK_JOB,
    step: 'months',
  };
  const found = await ctx.cursorStore.get(key);
  // A finished re-check is not resumed: this is a new one, from the first month.
  const saved = found && !found.done ? found : null;
  const startedIso = saved?.meta?.startedAt ?? new Date(ctx.clock.now()).toISOString();
  const last = monthOfMs(ctx.clock.now());
  const stored = await storedWindow(ctx.cursorStore, ctx.companyId);
  const first = stored[0] ?? addMonths(last, -(ctx.months ?? 24));
  const months = monthsBetween(first, last);
  const reportsChanged: { report: QuickBooksReportName; month: Month }[] = [];
  let count = saved?.count ?? 0;
  for (const month of months) {
    if (saved?.cursor && month <= saved.cursor) continue;
    reportsChanged.push(...(await repullMonths(ctx, [month])));
    count++;
    await ctx.cursorStore.set(key, {
      cursor: month,
      done: false,
      count,
      meta: { startedAt: startedIso },
      updatedAt: new Date(ctx.clock.now()).toISOString(),
    });
    if (month !== last && ctx.outOfTime?.())
      return { done: false, months, reportsChanged, resumed: !!saved?.cursor };
  }
  await ctx.cursorStore.set(key, {
    cursor: last,
    done: true,
    count,
    meta: { startedAt: startedIso },
    updatedAt: new Date(ctx.clock.now()).toISOString(),
  });
  await ctx.cursorStore.set(
    { companyId: ctx.companyId, source: 'quickbooks', job: QB_CDC_JOB, step: QB_CDC_STEP },
    { cursor: startedIso, done: false, count: 0, updatedAt: new Date(ctx.clock.now()).toISOString() },
  );
  return { done: true, months, reportsChanged, resumed: !!saved?.cursor };
}
