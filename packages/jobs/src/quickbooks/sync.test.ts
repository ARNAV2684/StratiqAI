import { InMemorySecretStore, type QbCleanBatch } from '@stratiq/connectors/quickbooks';
import { quickBooksHarness } from '@stratiq/connectors/testing';
import { describe, expect, it } from 'vitest';
import {
  cleanQuickBooksCompany,
  planQuickBooksSync,
  readQuickBooks,
  type QuickBooksSyncDeps,
  type QuickBooksSyncTarget,
} from './sync';

/** The ledger as the database writer keeps it: a written month replaces its lines (ADR-0073). */
class MemorySink {
  lines = new Map<string, { month: string; deleted: boolean }>();
  writes: { months: string[] }[] = [];
  progressSeen = 0;
  async progress() {
    this.progressSeen += 1;
  }
  async writeClean(_companyId: string, rows: QbCleanBatch, months: string[]) {
    this.writes.push({ months });
    const kept = new Set(rows.qb_ledger_lines.map((l) => l.id));
    for (const [id, line] of this.lines)
      if (months.includes(line.month) && !kept.has(id)) line.deleted = true;
    for (const l of rows.qb_ledger_lines)
      this.lines.set(l.id, { month: l.txn_date.slice(0, 7), deleted: false });
    return { qb_ledger_lines: rows.qb_ledger_lines.length };
  }
  async approvalExpires() {}
  async broken() {}
  async retireClean() {
    for (const line of this.lines.values()) line.deleted = true;
    return { qb_ledger_lines: this.lines.size };
  }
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
  return { h, sink, deps, target };
}

describe('a QuickBooks sync on the practice books (fake QuickBooks, in-memory stores)', () => {
  it('first load → cleaned ledger, reading only; then the change feed', async () => {
    const { h, sink, deps, target } = setup();
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('first-load');

    const read = await readQuickBooks(deps, target, 'first-load');
    expect(read.monthsTouched.length).toBeGreaterThan(0);
    expect(sink.progressSeen).toBeGreaterThan(0);
    const cleaned = await cleanQuickBooksCompany(deps, target);
    expect(cleaned.problems).toEqual([]);
    expect(cleaned.written.qb_ledger_lines).toBeGreaterThan(0);
    expect(cleaned.ledgerLines).toBe(cleaned.written.qb_ledger_lines);
    expect(cleaned.tieOut.gaps).toEqual([]);
    expect(h.server.nonGetCalls).toEqual([]);

    // Finished first load: it counts as this month's full read, so the change feed runs (E32).
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('change-feed');
  });

  it('the monthly full re-check runs once a month, then the change feed again (E32)', async () => {
    const { h, deps, target } = setup();
    await readQuickBooks(deps, target, 'first-load');
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('change-feed');

    h.clock.set(Date.UTC(2026, 11, 2, 3)); // 2 December: a new month
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('full-recheck');
    await readQuickBooks(deps, target, 'full-recheck');
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('change-feed');

    h.clock.set(Date.UTC(2026, 11, 28, 3)); // later in December: still not due
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('change-feed');
    h.clock.set(Date.UTC(2027, 0, 2, 3)); // January: due again, and it starts from the first month
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('full-recheck');
    const january = await readQuickBooks(deps, target, 'full-recheck');
    expect(january.monthsTouched.length).toBeGreaterThan(0);
    expect(h.server.nonGetCalls).toEqual([]);
  });

  it('a transaction deleted in QuickBooks: its month is pulled again and its lines are marked, not erased', async () => {
    const { h, sink, deps, target } = setup();
    await readQuickBooks(deps, target, 'first-load');
    await cleanQuickBooksCompany(deps, target);
    const before = [...sink.lines.entries()].filter(([id]) => id.startsWith('qb:line:330:'));
    expect(before.length).toBeGreaterThan(0);

    h.clock.advance(3600_000);
    h.books.deleteTxn('330', new Date(h.clock.now() - 5 * 60_000).toISOString()); // the uncategorised October expense
    const read = await readQuickBooks(deps, target, 'change-feed');
    expect(read).toMatchObject({ plan: 'change-feed', counts: { deleted: 1 }, monthsTouched: ['2026-10'] });
    await cleanQuickBooksCompany(deps, target);
    const after = [...sink.lines.entries()].filter(([id]) => id.startsWith('qb:line:330:'));
    expect(after.map(([, l]) => l.deleted)).toEqual(after.map(() => true));
    expect(h.server.nonGetCalls).toEqual([]);
  });
});
