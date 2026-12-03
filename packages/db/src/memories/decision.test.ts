// S12.2.4 · A saved decision becomes a memory on its own, on a pretend client: what it reads and writes, that
// a figure in the founder's reason is kept as written with nothing stored as a fact, and that it never throws.
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { decisionTopic, rememberDecision } from './index';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const EVENT = 'f0000000-0000-4000-8000-00000000000a';
const MEMORY = '10000000-0000-4000-8000-000000000001';

type Call = [string, ...unknown[]];
type Reply = { data: unknown; error: unknown };

/** A pretend Supabase client: it records each query's calls and answers the n-th query with `replies[n]`. */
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
      const reply = replies[queries.length] ?? { data: null, error: null };
      queries.push(calls);
      return builder(calls, reply);
    },
  } as unknown as Db;
  return { db, queries };
}

const call = (q: Call[], name: string) => q.filter((c) => c[0] === name);

const event = (over: Record<string, unknown> = {}) => ({
  data: {
    id: EVENT,
    company_id: ACME,
    kind: 'assumptions_saved',
    reason: 'Hire 2 at $10k because the beta needs support',
    changes: ['hires', 'revenue_growth'],
    occurred_at: '2026-12-03T10:15:00Z',
    ...over,
  },
  error: null,
});

describe('rememberDecision', () => {
  it('reads the decision of this company only, and keeps the founder’s reason as written', async () => {
    const logs: string[] = [];
    const { db, queries } = pretendDb(event(), { data: { id: MEMORY }, error: null });
    const result = await rememberDecision(db, ACME, EVENT, (m) => logs.push(m));

    expect(result).toEqual({ status: 'remembered', memoryId: MEMORY });
    const [read, write] = queries;
    expect(read![0]).toEqual(['from', 'decision_events']);
    expect(call(read!, 'eq')).toEqual([
      ['eq', 'company_id', ACME],
      ['eq', 'id', EVENT],
    ]);
    expect(write![0]).toEqual(['from', 'memories']);
    expect(call(write!, 'insert')[0]![1]).toEqual({
      company_id: ACME,
      status: 'confirmed',
      author_kind: 'system',
      source_kind: 'decision',
      source_event_id: EVENT,
      kind: 'decision',
      // The figure stays in the founder's own words; nothing is stored as a stated amount (rule 6).
      body: 'Hire 2 at $10k because the beta needs support',
      topic: 'Changed hires and revenue growth',
      stated: null,
      valid_from: '2026-12-03',
      valid_to: null,
    });
    expect(logs).toEqual([]);
  });

  it('only a saved what-if becomes a memory', async () => {
    for (const kind of ['item_dismissed', 'bank_account_confirmed']) {
      const { db, queries } = pretendDb(event({ kind }));
      expect(await rememberDecision(db, ACME, EVENT)).toEqual({ status: 'skipped', why: 'not_a_what_if' });
      expect(queries).toHaveLength(1);
    }
  });

  it('skips a decision it can’t find, another company’s, or one without a reason', async () => {
    const missing = pretendDb({ data: null, error: null });
    expect(await rememberDecision(missing.db, ACME, EVENT)).toEqual({ status: 'skipped', why: 'not_found' });

    const other = pretendDb(event({ company_id: 'c0000000-0000-4000-8000-00000000000b' }));
    expect(await rememberDecision(other.db, ACME, EVENT)).toEqual({ status: 'skipped', why: 'not_found' });
    expect(other.queries).toHaveLength(1);

    const blank = pretendDb(event({ reason: '   ' }));
    expect(await rememberDecision(blank.db, ACME, EVENT)).toEqual({ status: 'skipped', why: 'no_reason' });
  });

  it('never throws, and its log names no words of the reason', async () => {
    const logs: string[] = [];
    const readFails = pretendDb({ data: null, error: { code: '42501', message: 'no' } });
    expect(await rememberDecision(readFails.db, ACME, EVENT, (m) => logs.push(m))).toEqual({
      status: 'failed',
    });

    // A second call for the same decision: the database's one-memory-per-decision index refuses it.
    const twice = pretendDb(event(), { data: null, error: { code: '23505', message: 'duplicate' } });
    expect(await rememberDecision(twice.db, ACME, EVENT, (m) => logs.push(m))).toEqual({ status: 'failed' });

    expect(logs).toEqual([
      "rememberDecision: the memory wasn't saved (42501)",
      "rememberDecision: the memory wasn't saved (23505)",
    ]);
    expect(logs.join(' ')).not.toMatch(/beta|\$10k/);
  });
});

describe('decisionTopic', () => {
  it('names what changed, never a value', () => {
    expect(decisionTopic(['hires'])).toBe('Changed hires');
    expect(decisionTopic(['revenue_growth', 'cap_first_year', 'hires'])).toBe(
      'Changed revenue growth, the first-year cap and hires',
    );
    expect(decisionTopic([])).toBeNull();
    expect(decisionTopic(null)).toBeNull();
    expect(decisionTopic(['something_new'])).toBeNull();
  });
});
