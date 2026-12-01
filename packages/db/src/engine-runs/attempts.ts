/**
 * S9.5.1 · The any-status read: did the company's newest engine run fail after its last good one?
 *
 * The read API (`read.ts`) reads successful runs only, so a failed update was invisible: the screens kept
 * the last good numbers with no warning. This read looks at the newest run whatever its status. Arnav,
 * 1 Dec 2026, "Last good numbers + a note": the screens keep the last good run and say the latest update
 * didn't finish.
 *
 * Kept apart from `EngineReadSource` on purpose: other packages implement that interface, and only the
 * dashboard needs this read. On the server it uses the signed-in person's own client, so the database's
 * policies (`can_read_company_data`) decide: a member only ever sees their own company's runs.
 *
 * The run's saved `error` text is never read here: the founder sees when it failed, not why in our words.
 */
import { DbError } from '../queries/accounts';
import type { Db } from '../types';

/** The newest run of a company, whatever its status: only what the screens need. */
export interface RunAttempt {
  id: string;
  companyId: string;
  createdAt: string;
  status: 'succeeded' | 'failed';
}

export interface RunAttemptSource {
  /** The company's newest run, succeeded or failed, or null when it has none. */
  newestRun(companyId: string): Promise<RunAttempt | null>;
}

/**
 * The failed update to warn about, or null. Only a failed run newer than the last good one counts; with
 * no good run at all, any newest failed run counts (the first load didn't finish).
 */
export function failedUpdate(
  newest: RunAttempt | null,
  lastGood: { id: string; createdAt: string } | null,
): RunAttempt | null {
  if (!newest || newest.status !== 'failed') return null;
  if (
    lastGood &&
    (newest.id === lastGood.id || Date.parse(newest.createdAt) <= Date.parse(lastGood.createdAt))
  )
    return null;
  return newest;
}

export function supabaseRunAttempts(db: Db): RunAttemptSource {
  return {
    async newestRun(companyId) {
      const { data, error } = await db
        .from('engine_runs')
        .select('id, company_id, created_at, status')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(1);
      if (error) throw new DbError('newestEngineRun', error.code, 'the read failed');
      const row = (data ?? [])[0];
      if (!row) return null;
      if (row.status !== 'succeeded' && row.status !== 'failed')
        throw new DbError('newestEngineRun', undefined, 'unknown run status');
      return { id: row.id, companyId: row.company_id, createdAt: row.created_at, status: row.status };
    },
  };
}
