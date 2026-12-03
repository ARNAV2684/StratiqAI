// S12.3.3, S12.7.1 · Recall's reads, on a pretend client: the company is named in the query itself, kept memories
// only, newest first and capped; and a person who belongs to two companies (so the table's policy would let both
// through) only ever gets the signed-in company's memories. (The policy itself is proven by pgTAP 0022.)
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { LIST_MAX } from './index';
import { memoryRecallDeps } from './recall';

const ACME = 'c0000000-0000-4000-8000-00000000000a';
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';

type Call = [string, ...unknown[]];

/** A pretend Supabase client that answers every query with `rows` and records the calls. */
function pretendDb(rows: unknown[]) {
  const calls: Call[] = [];
  const builder = (): unknown =>
    new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === 'then') return (resolve: (v: unknown) => void) => resolve({ data: rows, error: null });
          return (...args: unknown[]) => {
            calls.push([prop, ...args]);
            return builder();
          };
        },
      },
    );
  const db = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder();
    },
  } as unknown as Db;
  return { db, calls };
}

const row = (id: string, company: string, body: string) => ({
  id,
  company_id: company,
  kind: 'plan',
  status: 'confirmed',
  body,
  topic: null,
  stated: null,
  source_kind: 'chat',
  source_conversation_id: null,
  source_message_id: null,
  source_quote: body,
  source_event_id: null,
  author_kind: 'member',
  author_user_id: null,
  chat_user_id: null,
  confidence: null,
  valid_from: null,
  valid_to: null,
  replaced_by_id: null,
  created_at: '2027-04-01T10:00:00Z',
  confirmed_at: '2027-04-01T10:00:00Z',
  edited_at: null,
  forgotten_at: null,
});

const OWN = '10000000-0000-4000-8000-000000000001';
const OTHER = '10000000-0000-4000-8000-000000000002';

describe('recall reads one company only (S12.3.3, S12.7.1)', () => {
  it('names the company in the query, reads kept memories only, newest first, capped', async () => {
    const { db, calls } = pretendDb([]);
    await memoryRecallDeps({ userDb: db, companyId: ACME }).reads.list({ companyId: ACME });
    expect(calls).toContainEqual(['from', 'memories']);
    expect(calls).toContainEqual(['eq', 'company_id', ACME]);
    expect(calls).toContainEqual(['in', 'status', ['confirmed', 'edited']]);
    expect(calls).toContainEqual(['order', 'created_at', { ascending: false }]);
    expect(calls).toContainEqual(['limit', LIST_MAX]);
    expect(LIST_MAX).toBe(500);
  });

  it('a person in two companies: the other company’s memory never comes out, even if the database returns it', async () => {
    // The table's policy lets a member of both companies read both; the query names one, and the reads drop any
    // row of the other that still came back.
    const { db } = pretendDb([
      row(OWN, ACME, 'Hire two engineers in Q1'),
      row(OTHER, GLOBEX, 'Globex plans to raise'),
    ]);
    const got = await memoryRecallDeps({ userDb: db, companyId: ACME }).reads.list({ companyId: ACME });
    expect(got.map((m) => m.id)).toEqual([OWN]);
  });

  it('refuses to read any company but the signed-in one', async () => {
    const { db, calls } = pretendDb([row(OTHER, GLOBEX, 'Globex plans to raise')]);
    const deps = memoryRecallDeps({ userDb: db, companyId: ACME });
    await expect(deps.reads.list({ companyId: GLOBEX })).rejects.toThrow();
    expect(calls).toEqual([]);
  });

  it('needs the signed-in company', () => {
    const { db } = pretendDb([]);
    expect(() => memoryRecallDeps({ userDb: db, companyId: '' })).toThrow();
  });
});
