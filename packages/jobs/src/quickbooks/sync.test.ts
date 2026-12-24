import { InMemorySecretStore, type QbCleanBatch } from '@stratiq/connectors/quickbooks';
import { quickBooksHarness } from '@stratiq/connectors/testing';
import { describe, expect, it } from 'vitest';
import { PART_MS } from '../parts';
import {
  cleanQuickBooksCompany,
  planQuickBooksSync,
  readQuickBooks,
  readQuickBooksInParts,
  readsRecentMonths,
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

/** A slow QuickBooks: every request takes 10 seconds. Records each job step and how long it took. */
function slowly() {
  const s = setup();
  s.h.server.intercept(() => (s.h.clock.advance(10_000), null));
  // Each step builds its own client, which counts its own requests.
  s.deps.clientFor = () => {
    const before = s.h.client.requestCount;
    return Object.create(s.h.client, { requestCount: { get: () => s.h.client.requestCount - before } });
  };
  const steps: { id: string; ms: number }[] = [];
  const run = async <T>(id: string, fn: () => Promise<T>): Promise<T> => {
    const from = s.h.clock.now();
    const out = await fn();
    steps.push({ id, ms: s.h.clock.now() - from });
    return out;
  };
  return { ...s, steps, run };
}

describe('a long read is split into job steps that go on where the last one stopped', () => {
  it('the first load: many short steps, each under the limit, and the same books as one long read', async () => {
    const { h, sink, deps, target, steps, run } = slowly();
    const seen: Record<string, number>[] = [];
    sink.progress = async (_run?: string, counts?: Record<string, number>) => void seen.push(counts ?? {});
    const read = await readQuickBooksInParts(run, deps, target, 'first-load');

    expect(steps.length).toBeGreaterThan(3);
    expect(steps.map((s) => s.id).slice(0, 3)).toEqual([
      'read-first-load',
      'read-first-load-part-2',
      'read-first-load-part-3',
    ]);
    // The host stops a step at 300 seconds; the longest one ends just past its own budget.
    expect(Math.max(...steps.map((s) => s.ms))).toBeLessThanOrEqual(PART_MS + 30_000);
    expect(read.counts.intuit_calls).toBe(h.client.requestCount);

    const whole = setup();
    const wholeRead = await readQuickBooks(whole.deps, whole.target, 'first-load');
    expect({ ...read.counts, intuit_calls: 0 }).toEqual({ ...wholeRead.counts, intuit_calls: 0 });
    expect(read.monthsTouched).toEqual(wholeRead.monthsTouched);
    expect((await cleanQuickBooksCompany(deps, target)).tieOut.gaps).toEqual([]);
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('change-feed');
    // The counts the founder watches never go backwards from one step to the next.
    const accounts = seen.map((c) => c.Account).filter((n) => n !== undefined);
    expect(accounts.length).toBe(seen.length - seen.findIndex((c) => c.Account !== undefined));
  });

  it('the monthly re-check too', async () => {
    const { h, deps, target, steps, run } = slowly();
    await readQuickBooksInParts(run, deps, target, 'first-load');
    h.clock.set(Date.UTC(2026, 11, 2, 3));
    steps.length = 0;
    const read = await readQuickBooksInParts(run, deps, target, 'full-recheck');
    expect(steps.length).toBeGreaterThan(3);
    expect(Math.max(...steps.map((s) => s.ms))).toBeLessThanOrEqual(PART_MS + 30_000);
    expect(read.counts.months).toBe(read.monthsTouched.length);
    expect(await planQuickBooksSync(deps, 'co_1')).toBe('change-feed');
  });

  it('a quick read stays one step, under the name it always had', async () => {
    const { h, deps, target, steps, run } = slowly();
    h.server.intercept(null);
    await readQuickBooksInParts(run, deps, target, 'first-load');
    expect(steps.map((s) => s.id)).toEqual(['read-first-load']);
  });
});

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

  it.each([
    ['the nightly sync reads two months', { kind: 'nightly' }, 2],
    ['Refresh now reads two months', { kind: 'refresh' }, 2],
    ['a sync Intuit’s webhook started reads none', { kind: 'refresh', cause: 'change' }, 0],
  ] as const)('with nothing reported changed, %s', async (_name, request, months) => {
    const { deps, target, h } = setup();
    await readQuickBooks(deps, target, 'first-load');
    h.clock.advance(3600_000);
    const run = <T>(_id: string, fn: () => Promise<T>) => fn();
    const read = await readQuickBooksInParts(run, deps, target, 'change-feed', readsRecentMonths(request));
    expect(read.monthsTouched).toEqual(['2026-10', '2026-11'].slice(0, months));
    expect(read.counts.months).toBe(months);
  });
});
