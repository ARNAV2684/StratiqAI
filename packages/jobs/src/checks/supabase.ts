/**
 * S13 chunk D · The checks' own reads on Postgres, with the server's key (the job has no signed-in
 * person). Every query names the company. Errors carry the operation and the database's code, never a
 * value. Reads only: the checks never change a number or a book row.
 */
import { DbError, type Db } from '@stratiq/db';
import type { CheckFacts, RunRecord } from './load';
import type { ConnectionState, Source } from './types';

const SOURCES: readonly Source[] = ['stripe', 'quickbooks'];
const STATUSES = ['pending', 'connected', 'error', 'disconnected'] as const;

export function supabaseCheckFacts(db: Db): CheckFacts {
  const fail = (operation: string, code: string | undefined): never => {
    throw new DbError(operation, code, 'the read failed');
  };
  const toRun = (row: {
    id: string;
    company_id: string;
    created_at: string;
    status: string;
    as_of: string | null;
  }): RunRecord => {
    if (row.status !== 'succeeded' && row.status !== 'failed') fail('checks.run', undefined);
    return {
      id: row.id,
      companyId: row.company_id,
      createdAt: row.created_at,
      status: row.status as RunRecord['status'],
      asOf: row.as_of,
    };
  };

  return {
    async isTestCompany(companyId) {
      const { data, error } = await db.from('companies').select('is_test').eq('id', companyId).maybeSingle();
      if (error) fail('checks.company', error.code);
      return data?.is_test ?? false;
    },

    async connections(companyId) {
      const { data, error } = await db
        .from('connections')
        .select('source, status, connected_at')
        .eq('company_id', companyId)
        .in('source', [...SOURCES]);
      if (error) fail('checks.connections', error.code);
      const out: ConnectionState[] = [];
      for (const c of data ?? []) {
        const source = SOURCES.find((s) => s === c.source);
        const status = STATUSES.find((s) => s === c.status);
        if (!source || !status) continue;
        // The newest finished sync of this source, and the newest that succeeded.
        const finished = await db
          .from('sync_runs')
          .select('status, finished_at')
          .eq('company_id', companyId)
          .eq('source', source)
          .neq('status', 'running')
          .order('finished_at', { ascending: false, nullsFirst: false })
          .limit(1)
          .maybeSingle();
        if (finished.error) fail('checks.lastSync', finished.error.code);
        const good = await db
          .from('sync_runs')
          .select('finished_at')
          .eq('company_id', companyId)
          .eq('source', source)
          .eq('status', 'succeeded')
          .order('finished_at', { ascending: false, nullsFirst: false })
          .limit(1)
          .maybeSingle();
        if (good.error) fail('checks.lastGoodSync', good.error.code);
        out.push({
          source,
          status,
          connectedAt: c.connected_at,
          lastGoodSyncAt: good.data?.finished_at ?? null,
          lastSyncFailed: finished.data?.status === 'failed',
        });
      }
      return out;
    },

    async run(runId) {
      const { data, error } = await db
        .from('engine_runs')
        .select('id, company_id, created_at, status, as_of')
        .eq('id', runId)
        .maybeSingle();
      if (error) fail('checks.run', error.code);
      return data ? toRun(data) : null;
    },

    async newestRun(companyId) {
      const { data, error } = await db
        .from('engine_runs')
        .select('id, company_id, created_at, status, as_of')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fail('checks.newestRun', error.code);
      if (!data) return null;
      const { id, companyId: company, createdAt, status } = toRun(data);
      return { id, companyId: company, createdAt, status };
    },

    async syncCompany(syncRunId) {
      const { data, error } = await db
        .from('sync_runs')
        .select('company_id')
        .eq('id', syncRunId)
        .maybeSingle();
      if (error) fail('checks.syncCompany', error.code);
      return data?.company_id ?? null;
    },

    async accountsToConfirm(companyId) {
      const { data, error } = await db
        .from('qb_accounts')
        .select('id, name')
        .eq('company_id', companyId)
        .eq('bank_needs_confirmation', true)
        .eq('active', true)
        .is('deleted_at', null)
        .order('id');
      if (error) fail('checks.accountsToConfirm', error.code);
      const accounts = data ?? [];
      if (accounts.length === 0) return [];
      // An account the founder has answered for (S10's decisions history) waits no more.
      const answered = await db
        .from('decision_events')
        .select('subject_id')
        .eq('company_id', companyId)
        .eq('kind', 'bank_account_confirmed')
        .in(
          'subject_id',
          accounts.map((a) => a.id),
        );
      if (answered.error) fail('checks.bankAnswers', answered.error.code);
      const done = new Set((answered.data ?? []).map((a) => a.subject_id));
      return accounts.filter((a) => !done.has(a.id)).map((a) => ({ id: a.id, name: a.name }));
    },
  };
}
