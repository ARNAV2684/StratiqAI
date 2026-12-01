// S9.5.1 · The any-status read (Arnav, 1 Dec 2026, the seam "Failed update shows the note"): a failed run
// newer than the last good one is reported, and the read names the company it was asked for.
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { failedUpdate, supabaseRunAttempts, type RunAttempt } from './attempts';

const GOOD = { id: 'run-7', createdAt: '2026-11-30T02:05:00Z' };
const attempt = (over: Partial<RunAttempt>): RunAttempt => ({
  id: 'run-8',
  companyId: 'c-acme',
  createdAt: '2026-12-01T02:05:00Z',
  status: 'failed',
  ...over,
});

describe('failedUpdate', () => {
  it('reports a failed run newer than the last good one', () => {
    expect(failedUpdate(attempt({}), GOOD)?.id).toBe('run-8');
  });
  it('says nothing when the newest run succeeded', () => {
    expect(failedUpdate(attempt({ status: 'succeeded' }), GOOD)).toBeNull();
  });
  it('says nothing when the newest run is the last good one', () => {
    expect(
      failedUpdate(attempt({ id: 'run-7', createdAt: GOOD.createdAt, status: 'succeeded' }), GOOD),
    ).toBeNull();
  });
  it('says nothing for a failed run older than the last good one', () => {
    expect(failedUpdate(attempt({ createdAt: '2026-11-29T02:05:00Z' }), GOOD)).toBeNull();
  });
  it('reports a failed first load (no good run yet)', () => {
    expect(failedUpdate(attempt({}), null)?.id).toBe('run-8');
  });
  it('says nothing when the company has no run at all', () => {
    expect(failedUpdate(null, null)).toBeNull();
  });
});

/** A pretend client that records the query and returns `rows`. */
function pretend(rows: Record<string, unknown>[]) {
  const calls: string[] = [];
  const chain = {
    select: (cols: string) => (calls.push(`select ${cols}`), chain),
    eq: (col: string, v: string) => (calls.push(`eq ${col} ${v}`), chain),
    order: (col: string, o: { ascending: boolean }) => (calls.push(`order ${col} ${o.ascending}`), chain),
    limit: async (n: number) => (calls.push(`limit ${n}`), { data: rows, error: null }),
  };
  const db = { from: (t: string) => (calls.push(`from ${t}`), chain) } as unknown as Db;
  return { db, calls };
}

describe('supabaseRunAttempts', () => {
  it('reads the newest run of the named company only, never its error text', async () => {
    const { db, calls } = pretend([
      { id: 'run-8', company_id: 'c-acme', created_at: '2026-12-01T02:05:00Z', status: 'failed' },
    ]);
    expect(await supabaseRunAttempts(db).newestRun('c-acme')).toEqual(attempt({}));
    expect(calls).toEqual([
      'from engine_runs',
      'select id, company_id, created_at, status',
      'eq company_id c-acme',
      'order created_at false',
      'order id false',
      'limit 1',
    ]);
  });
  it('is null when the company has no run', async () => {
    expect(await supabaseRunAttempts(pretend([]).db).newestRun('c-acme')).toBeNull();
  });
  it('refuses a status it does not know', async () => {
    const { db } = pretend([
      { id: 'x', company_id: 'c-acme', created_at: '2026-12-01T00:00:00Z', status: 'odd' },
    ]);
    await expect(supabaseRunAttempts(db).newestRun('c-acme')).rejects.toThrow('unknown run status');
  });
});
