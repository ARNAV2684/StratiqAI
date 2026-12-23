/**
 * S8.7 · The read API's source on Postgres. Pass the signed-in person's client: the policies on
 * `engine_runs`, `engine_results`, `result_sources` and the cleaned tables then decide what it can read
 * (S8.7.3), and every query also names the company. Errors carry the operation and the database's code,
 * never a value.
 */
import type { ResultKey, Unit } from '@stratiq/engine';
import { onlyCompanyRows } from '../company-scope';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';
import type { EngineReadSource, EngineRunInfo, SavedResult } from './read';

const PAGE = 1000;

/** `%`, `_` and `\` are wildcards in a LIKE pattern; metric names have underscores. */
const likePrefix = (prefix: string) => `${prefix.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function supabaseEngineReadSource(db: Db): EngineReadSource {
  const fail = (operation: string, code: string | undefined): never => {
    throw new DbError(operation, code, 'the read failed');
  };
  return {
    async latestRun(companyId) {
      const { data, error } = await db.rpc('latest_engine_run', { p_company_id: companyId });
      if (error) fail('latestEngineRun', error.code);
      const row = (data ?? [])[0];
      if (!row) return null;
      return {
        id: row.id,
        companyId: row.company_id,
        createdAt: row.created_at,
        trigger: row.trigger,
        status: row.status as EngineRunInfo['status'],
        asOf: row.as_of,
        dataVersion: row.data_version,
        rulesVersion: row.rules_version,
        assumptionsVersion: row.assumptions_version,
        inputHash: row.input_hash,
        resultCount: row.result_count,
      };
    },

    async results(companyId, runId, filter) {
      if (filter.metrics?.length === 0) return [];
      const out: SavedResult[] = [];
      for (let from = 0; ; from += PAGE) {
        let query = db
          .from('engine_results')
          .select('metric, period, scenario, value, unit, label')
          .eq('company_id', companyId)
          .eq('run_id', runId);
        if (filter.metric !== undefined) query = query.eq('metric', filter.metric);
        if (filter.metrics !== undefined) query = query.in('metric', [...filter.metrics]);
        if (filter.metricPrefix !== undefined) query = query.like('metric', likePrefix(filter.metricPrefix));
        if (filter.period !== undefined) query = query.eq('period', filter.period);
        if (filter.scenario !== undefined) query = query.eq('scenario', filter.scenario);
        const { data, error } = await query
          .order('metric')
          .order('period')
          .order('scenario')
          .range(from, from + PAGE - 1);
        if (error) fail('engineResults', error.code);
        const rows = data ?? [];
        out.push(...rows.map((r) => ({ ...r, unit: r.unit as Unit })));
        if (rows.length < PAGE) return out;
      }
    },

    async sourcePage(companyId, runId, key, offset, limit) {
      const { data, error } = await db.rpc('engine_result_sources_page', {
        p_company_id: companyId,
        p_run_id: runId,
        p_metric: key.metric,
        p_period: key.period,
        p_scenario: key.scenario,
        p_offset: offset,
        p_limit: limit,
      });
      if (error) fail('engineResultSourcesPage', error.code);
      const row = (data ?? [])[0];
      return row ? { total: row.total, ids: row.source_ids } : null;
    },

    async sourceRows(companyId, table, column, ids) {
      if (ids.length === 0) return [];
      // The table and column come from SOURCE_TABLES, never from a request.
      const { data, error } = await db
        .from(table as 'qb_ledger_lines')
        .select('*')
        .eq('company_id', companyId)
        .in(column as 'id', [...ids]);
      if (error) fail('engineSourceRows', error.code);
      // SEC5.B: every one of these tables says whose row it is, so each row is checked once more.
      return onlyCompanyRows(
        'engineSourceRows',
        companyId,
        (data ?? []) as unknown as Record<string, unknown>[],
      );
    },

    async runSourceIds(companyId, runId) {
      const out: string[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db
          .from('result_sources')
          .select('source_ids')
          .eq('company_id', companyId)
          .eq('run_id', runId)
          .order('metric')
          .order('period')
          .order('scenario')
          .range(from, from + PAGE - 1);
        if (error) fail('engineRunSourceIds', error.code);
        const rows = data ?? [];
        for (const r of rows) out.push(...r.source_ids);
        if (rows.length < PAGE) return out;
      }
    },

    async sourcesOfMetrics(companyId, runId, metrics) {
      if (metrics.length === 0) return [];
      const out: { key: ResultKey; ids: string[] }[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db
          .from('result_sources')
          .select('metric, period, scenario, source_ids')
          .eq('company_id', companyId)
          .eq('run_id', runId)
          .in('metric', [...metrics])
          .order('metric')
          .order('period')
          .order('scenario')
          .range(from, from + PAGE - 1);
        if (error) fail('engineSourcesOfMetrics', error.code);
        const rows = data ?? [];
        for (const r of rows)
          out.push({ key: { metric: r.metric, period: r.period, scenario: r.scenario }, ids: r.source_ids });
        if (rows.length < PAGE) return out;
      }
    },
  };
}
