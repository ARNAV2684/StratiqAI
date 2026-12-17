import {
  QB_CDC_JOB,
  QB_FIRST_LOAD_JOB,
  QB_FULL_RECHECK_JOB,
  QB_LIST_ENTITIES,
  QB_REPORTS,
  QB_TRANSACTION_ENTITIES,
  reportObjectType,
  type Clock,
  type CursorStore,
  type RawStore,
} from '@stratiq/connectors/quickbooks';

/**
 * QB-B · A company that connects a **different** QuickBooks company (realm) gets a full first load
 * of the new one, and nothing of the old one stays in its numbers.
 *
 * Before (parked 5 Dec 2026): the sync planner read only the saved cursors, so after a switch (from an
 * Intuit sandbox company to a real one, say) it ran the change feed, missed the new company's history,
 * and kept the old company's rows. Now every sync first compares the connected realm's fingerprint
 * with the one its stored data came from (a cursor of its own). On a change:
 *   1. every stored QuickBooks copy gets a new version marked deleted (nothing is erased);
 *   2. every cleaned QuickBooks row is marked deleted (`sink.retireClean`);
 *   3. the first-load, full-recheck and change-feed cursors are cleared, so the planner reads
 *      everything again;
 *   4. only then is the new fingerprint saved, so a sync that stops part-way does it again.
 * Each step can run twice safely.
 */

export const QB_REALM_JOB = 'realm';
const REALM_STEP = 'current';

/** Every kind of copy the QuickBooks first load and change feed store. */
export const QB_STORED_OBJECT_TYPES: readonly string[] = [
  'CompanyInfo',
  'Preferences',
  ...QB_LIST_ENTITIES,
  ...QB_TRANSACTION_ENTITIES,
  ...QB_REPORTS.map(reportObjectType),
];

export interface QuickBooksRealmDeps {
  rawStore: RawStore;
  cursorStore: CursorStore;
  clock: Clock;
  /** Marks every cleaned QuickBooks row of the company deleted; returns counts per table. */
  retireClean(companyId: string, atIso: string): Promise<Record<string, number>>;
}

export type QuickBooksRealmCheck =
  | { switched: false; firstSeen: boolean }
  | { switched: true; copiesRetired: number; rowsRetired: Record<string, number> };

export async function checkQuickBooksRealm(
  deps: QuickBooksRealmDeps,
  input: { companyId: string; realmHash: string; syncRunId: string },
): Promise<QuickBooksRealmCheck> {
  const key = {
    companyId: input.companyId,
    source: 'quickbooks' as const,
    job: QB_REALM_JOB,
    step: REALM_STEP,
  };
  const saved = await deps.cursorStore.get(key);
  const nowMs = deps.clock.now();
  const atIso = new Date(nowMs).toISOString();
  const remember = () =>
    deps.cursorStore.set(key, {
      cursor: null,
      done: true,
      count: 0,
      meta: { realmHash: input.realmHash },
      updatedAt: atIso,
    });

  if (saved?.meta?.realmHash === input.realmHash) return { switched: false, firstSeen: false };
  // No fingerprint yet: a connection from before this check. Its stored data came from the realm it
  // is connected to now (the 5 Dec switch was cleared by hand), so it is only remembered.
  if (!saved?.meta?.realmHash) {
    await remember();
    return { switched: false, firstSeen: true };
  }

  let copiesRetired = 0;
  for (const objectType of QB_STORED_OBJECT_TYPES) {
    const latest = await deps.rawStore.listLatest({
      companyId: input.companyId,
      source: 'quickbooks',
      objectType,
    });
    for (const record of latest) {
      if (record.deleted) continue;
      const put = await deps.rawStore.put({
        companyId: input.companyId,
        source: 'quickbooks',
        objectType,
        sourceId: record.sourceId,
        payload: record.payload,
        deleted: true,
        syncRunId: input.syncRunId,
        receivedAt: atIso,
        sourceTimestamp: Math.floor(nowMs / 1000),
      });
      if (put.inserted) copiesRetired++;
    }
  }
  const rowsRetired = await deps.retireClean(input.companyId, atIso);
  for (const job of [QB_FIRST_LOAD_JOB, QB_FULL_RECHECK_JOB, QB_CDC_JOB])
    await deps.cursorStore.clearJob({ companyId: input.companyId, source: 'quickbooks', job });
  await remember();
  return { switched: true, copiesRetired, rowsRetired };
}
