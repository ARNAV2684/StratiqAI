// App review of 23 Dec 2026, item 10 · "Refresh now" is limited to one every 5 minutes and 12 a day. A sync that
// Intuit's webhook started doesn't count: it skips the payroll and card payments that "Refresh now" finds.
import { describe, expect, it } from 'vitest';
import type { Db } from '../index';
import { finishQuickBooksSyncRun, recentQuickBooksSyncs } from './quickbooks';

type Row = { kind: string; status: string; started_at: string; counts?: unknown };

/** One company's `sync_runs`: a read returns every row, an update is applied to the last one. */
function dbWith(rows: Row[]): Db {
  const query = {
    select: () => query,
    eq: () => query,
    or: () => query,
    update: (patch: object) => {
      Object.assign(rows.at(-1)!, patch);
      return query;
    },
    then: (done: (answer: unknown) => void) => done({ data: rows, error: null }),
  };
  return { from: () => query } as unknown as Db;
}
const AT = '2026-12-24T10:00:00.000Z';
const run = (over: Partial<Row> = {}): Row => ({
  kind: 'refresh',
  status: 'running',
  started_at: AT,
  counts: {},
  ...over,
});
const finish = (db: Db, startedByChange: boolean) =>
  finishQuickBooksSyncRun(db, {
    syncRunId: 'run-1',
    companyId: 'co-1',
    status: 'failed',
    finishedAt: AT,
    counts: { Invoice: 3 },
    startedByChange,
  });

describe('which QuickBooks syncs count as "Refresh now"', () => {
  it('one a person asked for counts', async () => {
    const db = dbWith([run()]);
    await finish(db, false);
    expect((await recentQuickBooksSyncs(db, 'co-1', AT)).refreshesMs).toEqual([Date.parse(AT)]);
  });

  it('one Intuit’s webhook started doesn’t', async () => {
    const db = dbWith([run()]);
    await finish(db, true);
    expect((await recentQuickBooksSyncs(db, 'co-1', AT)).refreshesMs).toEqual([]);
  });

  it('a sync still running holds the button back, whoever started it', async () => {
    expect((await recentQuickBooksSyncs(dbWith([run()]), 'co-1', AT)).running).toBe(true);
  });

  it('nightly syncs and first loads never count', async () => {
    const db = dbWith([run({ kind: 'nightly' }), run({ kind: 'first_load' })]);
    expect((await recentQuickBooksSyncs(db, 'co-1', AT)).refreshesMs).toEqual([]);
  });
});
