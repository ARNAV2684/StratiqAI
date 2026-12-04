// S12.4.2 · "Pause memory" on a pretend client: what each call sends, that another company's switch is never
// read as this one's, that who and when are never sent (the database writes them), and that a new memory
// refused while paused becomes the store's `memory_paused` code. (Who may flip it, and the refusal itself,
// are proven by pgTAP 0024.)
import { describe, expect, it } from 'vitest';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import { MEMORY_PAUSED, NEVER_PAUSED, isMemoryPaused, memoryPause, memoryWrites } from './index';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';
const MEMBER = 'a0000000-0000-4000-8000-000000000003';

type Call = [string, ...unknown[]];
type Reply = { data: unknown; error: unknown };

function pretendDb(...replies: Reply[]) {
  const queries: Call[][] = [];
  const builder = (calls: Call[], reply: Reply): unknown =>
    new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === 'then') return (resolve: (v: unknown) => void) => resolve(reply);
          return (...args: unknown[]) => {
            calls.push([prop, ...args]);
            return builder(calls, reply);
          };
        },
      },
    );
  const db = {
    from: (table: string) => {
      const calls: Call[] = [['from', table]];
      const reply = replies[queries.length] ?? { data: [], error: null };
      queries.push(calls);
      return builder(calls, reply);
    },
  } as unknown as Db;
  return { db, queries };
}

describe('memoryPause.read', () => {
  it('reads this company’s switch', async () => {
    const { db, queries } = pretendDb({
      data: [{ company_id: ACME, paused: true, changed_at: '2026-12-04T10:00:00Z', changed_by: MEMBER }],
      error: null,
    });
    expect(await memoryPause(db).read(ACME)).toEqual({
      paused: true,
      changedAt: '2026-12-04T10:00:00Z',
      changedBy: MEMBER,
    });
    expect(queries[0]).toContainEqual(['from', 'memory_settings']);
    expect(queries[0]).toContainEqual(['eq', 'company_id', ACME]);
  });

  it('never switched means on; another company’s row is never this one’s', async () => {
    expect(await memoryPause(pretendDb({ data: [], error: null }).db).read(ACME)).toEqual(NEVER_PAUSED);
    const other = pretendDb({
      data: [{ company_id: GLOBEX, paused: true, changed_at: '2026-12-04T10:00:00Z', changed_by: null }],
      error: null,
    });
    expect(await memoryPause(other.db).read(ACME)).toEqual(NEVER_PAUSED);
  });

  it('a refused read names the operation, not a value', async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'permission denied' } });
    await expect(memoryPause(db).read(ACME)).rejects.toThrow('readMemoryPause: the database refused it');
  });
});

describe('memoryPause.set', () => {
  it('upserts only the company and the switch: who and when are the database’s', async () => {
    const { db, queries } = pretendDb({
      data: { paused: true, changed_at: '2026-12-04T10:00:00Z', changed_by: MEMBER },
      error: null,
    });
    expect(await memoryPause(db).set({ companyId: ACME, paused: true })).toEqual({
      paused: true,
      changedAt: '2026-12-04T10:00:00Z',
      changedBy: MEMBER,
    });
    expect(queries[0]).toContainEqual([
      'upsert',
      { company_id: ACME, paused: true },
      { onConflict: 'company_id' },
    ]);
  });

  it('a refusal (a viewer, no named person) throws with the database’s code', async () => {
    const { db } = pretendDb({ data: null, error: { code: '42501', message: 'x' } });
    const failed = await memoryPause(db)
      .set({ companyId: ACME, paused: true })
      .catch((e: unknown) => e);
    expect(failed).toBeInstanceOf(DbError);
    expect((failed as DbError).code).toBe('42501');
    expect(isMemoryPaused(failed)).toBe(false);
  });
});

describe('a new memory while paused', () => {
  it('becomes the store’s memory_paused code, which callers answer with a fixed sentence', async () => {
    const { db } = pretendDb({
      data: null,
      error: { code: 'P0001', message: 'memory is paused for this company', hint: MEMORY_PAUSED },
    });
    const failed = await memoryWrites(db)
      .remember({
        companyId: ACME,
        userId: MEMBER,
        memory: { kind: 'plan', body: 'Raise in March' },
        from: { kind: 'memory_page' },
      })
      .catch((e: unknown) => e);
    expect(isMemoryPaused(failed)).toBe(true);
    expect((failed as Error).message).toBe('rememberMemory: memory is paused');
  });

  it('any other refusal is not "paused"', async () => {
    const { db } = pretendDb({ data: null, error: { code: 'P0001', message: 'something else' } });
    const failed = await memoryWrites(db)
      .remember({
        companyId: ACME,
        userId: MEMBER,
        memory: { kind: 'plan', body: 'Raise in March' },
        from: { kind: 'memory_page' },
      })
      .catch((e: unknown) => e);
    expect(isMemoryPaused(failed)).toBe(false);
  });
});
