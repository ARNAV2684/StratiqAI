// Saving raw copies in groups: how many requests a page costs, that the rules of a single `put` still hold
// (same content twice is stored once, a change is a new version), and that two writers racing never store a
// version twice. On a small pretend table; `stores.db.test.ts` runs the same rules on Postgres in CI.
import { InMemoryRawStore, type RawRecordInput } from '@stratiq/connectors/stripe-data';
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { SupabaseRawStore } from './stores';

type Row = Record<string, unknown> & { source_id: string; version: number };

/** A pretend `raw_records`: 1,000 rows a request at most, and the unique (object, version) key. */
function pretendTable(o: { beforeInsert?: (rows: Row[], n: number) => void } = {}) {
  const rows: Row[] = [];
  const requests: { kind: 'select' | 'insert'; ids: number }[] = [];
  const clash = (list: Row[]) =>
    list.some((r) =>
      rows.some(
        (x) => x.object_type === r.object_type && x.source_id === r.source_id && x.version === r.version,
      ),
    );
  const db = {
    from: () => ({
      select: (columns: string) => {
        let found = [...rows];
        let ids = 0;
        const q = {
          eq: (c: string, v: unknown) => ((found = found.filter((r) => r[c] === v)), q),
          in: (c: string, v: unknown[]) => (
            (ids = v.length),
            (found = found.filter((r) => v.includes(r[c]))),
            q
          ),
          order: () => q,
          range: async (from: number, to: number) => {
            requests.push({ kind: 'select', ids });
            const sorted = found.toSorted(
              (a, b) => a.source_id.localeCompare(b.source_id) || b.version - a.version,
            );
            const names = columns.split(',').map((c) => c.trim());
            return {
              data: sorted
                .slice(from, Math.min(to + 1, from + 1000))
                .map((r) => Object.fromEntries(names.map((n) => [n, r[n]]))),
              error: null,
            };
          },
        };
        return q;
      },
      insert: async (list: Row[]) => {
        requests.push({ kind: 'insert', ids: list.length });
        o.beforeInsert?.(rows, requests.filter((r) => r.kind === 'insert').length);
        if (clash(list)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        rows.push(...list);
        return { data: null, error: null };
      },
    }),
  } as unknown as Db;
  return { db, rows, requests };
}

const input = (
  sourceId: string,
  payload: unknown = { id: sourceId },
  over: Partial<RawRecordInput> = {},
) => ({
  companyId: 'co_1',
  source: 'stripe' as const,
  objectType: 'charge',
  sourceId,
  payload,
  syncRunId: 'run',
  receivedAt: '2026-12-23T00:00:00.000Z',
  sourceTimestamp: 1_800_000_000,
  ...over,
});
const many = (n: number) => Array.from({ length: n }, (_, i) => input(`ch_${String(i).padStart(4, '0')}`));

describe('putMany', () => {
  it('stores 1,000 records in 20 requests, not 2,000', async () => {
    const t = pretendTable();
    expect(await new SupabaseRawStore(t.db).putMany(many(1000))).toEqual(Array(1000).fill(true));
    expect(t.rows).toHaveLength(1000);
    expect(t.requests).toHaveLength(20);
  });

  it('writes only what is new or changed, and says which', async () => {
    const t = pretendTable();
    const store = new SupabaseRawStore(t.db);
    await store.putMany([input('a'), input('b')]);
    const changed = [
      input('a'),
      input('b', { id: 'b', paid: true }),
      input('c'),
      input('a', undefined, { deleted: true }),
    ];
    expect(await store.putMany(changed)).toEqual([false, true, true, true]);
    expect(t.rows.map((r) => [r.source_id, r.version, r.deleted])).toEqual([
      ['a', 1, false],
      ['b', 1, false],
      ['b', 2, false],
      ['c', 1, false],
      ['a', 2, true],
    ]);
  });

  it('sends no write at all when nothing changed', async () => {
    const t = pretendTable();
    const store = new SupabaseRawStore(t.db);
    await store.putMany(many(5));
    await store.putMany(many(5));
    expect(t.requests.filter((r) => r.kind === 'insert')).toHaveLength(1);
    expect(await store.putMany([])).toEqual([]);
  });

  it('ends exactly as one put after another would, the same object twice in one group included', async () => {
    const list = [
      input('a', { v: 1 }),
      input('a', { v: 1 }),
      input('a', { v: 2 }),
      input('b'),
      input('a', { v: 1 }),
    ];
    const t = pretendTable();
    const memory = new InMemoryRawStore();
    const one = [];
    for (const i of list) one.push((await memory.put(i)).inserted);
    expect(await new SupabaseRawStore(t.db).putMany(list)).toEqual(one);
    expect(await new InMemoryRawStore().putMany(list)).toEqual(one);
    expect(t.rows.map((r) => [r.source_id, r.version, r.payload_hash]).sort()).toEqual(
      memory
        .all()
        .map((r) => [r.sourceId, r.version, r.hash])
        .sort(),
    );
  });

  it('keeps each kind of object apart', async () => {
    const t = pretendTable();
    const store = new SupabaseRawStore(t.db);
    await store.putMany([input('x')]);
    expect(await store.putMany([input('x', undefined, { objectType: 'refund' })])).toEqual([true]);
  });

  it('another writer gets in first: looks again, and never stores a version twice', async () => {
    let theirs = false;
    const t = pretendTable({
      beforeInsert: (rows, n) => {
        if (n !== 1) return;
        theirs = true;
        rows.push({ ...mine[0]!, version: 1 } as Row);
      },
    });
    const probe = pretendTable();
    await new SupabaseRawStore(probe.db).putMany([input('a')]);
    const mine = probe.rows;
    expect(await new SupabaseRawStore(t.db).putMany([input('a'), input('b')])).toEqual([false, true]);
    expect(theirs).toBe(true);
    expect(t.rows.map((r) => [r.source_id, r.version])).toEqual([
      ['a', 1],
      ['b', 1],
    ]);
  });

  it('reads past the first 1,000 stored versions to find the newest', async () => {
    const t = pretendTable();
    const store = new SupabaseRawStore(t.db);
    await store.putMany([input('a')]);
    const [a] = t.rows;
    for (let v = 2; v <= 1100; v++) t.rows.push({ ...a!, version: v, payload_hash: `h${v}` });
    await store.putMany([input('b', { v: 'old' })]);
    expect(await store.putMany([input('a'), input('b', { v: 'old' })])).toEqual([true, false]);
    expect(t.rows.at(-1)).toMatchObject({ source_id: 'a', version: 1101 });
  });
});
