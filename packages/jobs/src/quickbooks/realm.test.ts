import { InMemorySecretStore, type QbCleanBatch } from '@stratiq/connectors/quickbooks';
import { quickBooksHarness } from '@stratiq/connectors/testing';
import { describe, expect, it } from 'vitest';
import { checkQuickBooksRealm, QB_STORED_OBJECT_TYPES } from './realm';
import {
  cleanQuickBooksCompany,
  planQuickBooksSync,
  readQuickBooks,
  type QuickBooksSyncDeps,
  type QuickBooksSyncTarget,
} from './sync';

/**
 * QB-B · A company that connects another QuickBooks company (realm) gets a full first load, and the
 * old company's data leaves its numbers (marked deleted, never erased). Fake QuickBooks and in-memory
 * stores, as in sync.test.ts.
 */

const OLD_REALM = 'a'.repeat(64);
const NEW_REALM = 'b'.repeat(64);

/** The cleaned tables as the database keeps them: rows by ID, `deleted` like `deleted_at`. */
class MemorySink {
  lines = new Map<string, { month: string; deleted: boolean }>();
  accounts = new Map<string, { deleted: boolean }>();
  retired: string[] = [];
  failRetireOnce = false;
  async progress() {}
  async writeClean(_companyId: string, rows: QbCleanBatch, months: string[]) {
    const kept = new Set(rows.qb_ledger_lines.map((l) => l.id));
    for (const [id, line] of this.lines)
      if (months.includes(line.month) && !kept.has(id)) line.deleted = true;
    for (const l of rows.qb_ledger_lines)
      this.lines.set(l.id, { month: l.txn_date.slice(0, 7), deleted: l.deleted_at !== null });
    for (const a of rows.qb_accounts) this.accounts.set(a.id, { deleted: a.deleted_at !== null });
    return { qb_ledger_lines: rows.qb_ledger_lines.length };
  }
  async approvalExpires() {}
  async broken() {}
  async retireClean(companyId: string) {
    if (this.failRetireOnce) {
      this.failRetireOnce = false;
      throw new Error('the database went away');
    }
    this.retired.push(companyId);
    for (const row of [...this.lines.values(), ...this.accounts.values()]) row.deleted = true;
    return { qb_ledger_lines: this.lines.size, qb_accounts: this.accounts.size };
  }
  liveLines = () => [...this.lines.values()].filter((l) => !l.deleted).length;
  liveAccounts = () => [...this.accounts.values()].filter((a) => !a.deleted).length;
}

function setup() {
  const h = quickBooksHarness();
  const sink = new MemorySink();
  const deps: QuickBooksSyncDeps = {
    rawStore: h.rawStore,
    cursorStore: h.cursorStore,
    secrets: new InMemorySecretStore(),
    sink,
    fetch: h.server.fetch,
    clock: h.clock,
    oauth: {
      clientId: 'id',
      clientSecret: 'secret',
      redirectUri: 'http://localhost:3000/api/connect/quickbooks/callback',
      stateSecret: 'state-secret',
      environment: 'sandbox',
    },
    clientFor: () => h.client,
  };
  const target: QuickBooksSyncTarget = { companyId: 'co_1', syncRunId: 'run_1' };
  const check = (realmHash: string) =>
    checkQuickBooksRealm(
      { ...deps, retireClean: (companyId) => sink.retireClean(companyId) },
      { companyId: 'co_1', realmHash, syncRunId: 'run_2' },
    );
  /** Everything stored for the company, newest copy of each object. */
  const latest = async () =>
    (
      await Promise.all(
        QB_STORED_OBJECT_TYPES.map((objectType) =>
          h.rawStore.listLatest({ companyId: 'co_1', source: 'quickbooks', objectType }),
        ),
      )
    ).flat();
  return { h, sink, deps, target, check, latest };
}

/** A first load and its cleaning, as one sync does. */
async function fullSync(s: ReturnType<typeof setup>) {
  await s.check(OLD_REALM);
  await readQuickBooks(s.deps, s.target, 'first-load');
  await cleanQuickBooksCompany(s.deps, s.target);
}

describe('another QuickBooks company is connected (QB-B)', () => {
  it('the first sync remembers the company; the same company again changes nothing', async () => {
    const s = setup();
    expect(await s.check(OLD_REALM)).toEqual({ switched: false, firstSeen: true });
    expect(await s.check(OLD_REALM)).toEqual({ switched: false, firstSeen: false });
    expect(s.sink.retired).toEqual([]);
  });

  it('a connection from before this check is remembered as it is: its data stays and the feed runs', async () => {
    const s = setup();
    await readQuickBooks(s.deps, s.target, 'first-load'); // stored before any fingerprint existed
    await cleanQuickBooksCompany(s.deps, s.target);
    expect(await s.check(OLD_REALM)).toEqual({ switched: false, firstSeen: true });
    expect(await planQuickBooksSync(s.deps, 'co_1')).toBe('change-feed');
    expect(s.sink.liveLines()).toBeGreaterThan(0);
  });

  it('a different company: every old copy and row is marked deleted, nothing erased, and the plan is a first load', async () => {
    const s = setup();
    await fullSync(s);
    const stored = await s.latest();
    const liveBefore = s.sink.liveLines();
    expect(liveBefore).toBeGreaterThan(0);
    expect(await planQuickBooksSync(s.deps, 'co_1')).toBe('change-feed');

    const result = await s.check(NEW_REALM);
    expect(result).toMatchObject({ switched: true, copiesRetired: stored.length });
    expect(s.sink.retired).toEqual(['co_1']);
    // Every stored object's newest copy is now a deleted one; the old copies are still there.
    const after = await s.latest();
    expect(after).toHaveLength(stored.length);
    expect(after.every((r) => r.deleted)).toBe(true);
    for (const r of stored.slice(0, 5)) {
      const history = await s.h.rawStore.history({
        companyId: 'co_1',
        source: 'quickbooks',
        objectType: r.objectType,
        sourceId: r.sourceId,
      });
      expect(history.map((v) => v.deleted)).toEqual([...history.slice(0, -1).map(() => false), true]);
    }
    expect(s.sink.liveLines()).toBe(0);
    expect(await planQuickBooksSync(s.deps, 'co_1')).toBe('first-load');

    // Cleaning now (before the new company is read) brings none of the old ledger back.
    await cleanQuickBooksCompany(s.deps, s.target);
    expect(s.sink.liveLines()).toBe(0);
    expect(s.sink.liveAccounts()).toBe(0);
    expect(s.h.server.nonGetCalls).toEqual([]);
  });

  it("then the new company's first load brings its rows back live, and the feed follows", async () => {
    const s = setup();
    await fullSync(s);
    const liveBefore = s.sink.liveLines();
    await s.check(NEW_REALM);

    const plan = await planQuickBooksSync(s.deps, 'co_1');
    expect(plan).toBe('first-load');
    const read = await readQuickBooks(s.deps, s.target, plan);
    expect(read.monthsTouched.length).toBeGreaterThan(0);
    const cleaned = await cleanQuickBooksCompany(s.deps, s.target);
    expect(cleaned.tieOut.gaps).toEqual([]);
    // The fake serves the same books for both companies, so the same rows come back, live again.
    expect(s.sink.liveLines()).toBe(liveBefore);
    expect((await s.latest()).every((r) => !r.deleted)).toBe(true);
    expect(await planQuickBooksSync(s.deps, 'co_1')).toBe('change-feed');
    expect(await s.check(NEW_REALM)).toEqual({ switched: false, firstSeen: false });
  });

  it('a check that stops part-way does it all again on the next sync', async () => {
    const s = setup();
    await fullSync(s);
    s.sink.failRetireOnce = true;
    await expect(s.check(NEW_REALM)).rejects.toThrow('the database went away');
    // The old fingerprint is still saved, so the next sync sees the switch again.
    const again = await s.check(NEW_REALM);
    expect(again).toMatchObject({ switched: true, copiesRetired: 0 });
    expect(s.sink.retired).toEqual(['co_1']);
    expect(await planQuickBooksSync(s.deps, 'co_1')).toBe('first-load');
  });
});
