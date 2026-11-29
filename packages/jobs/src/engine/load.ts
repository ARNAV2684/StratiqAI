/**
 * S8.1.3 · The engine's input loader: it reads a company's cleaned rows from the database, and only
 * the fields the metric map lets a metric read (owner's Q1: "nothing feeds a number unless it's
 * listed"). The engine itself never touches the database; this runs outside it, in the run job.
 *
 * Where the rows come from is an `EngineInputSource`: `supabaseEngineInputSource` on the server, a
 * pretend one in tests.
 */
import { CANONICAL_FILES, METRIC_MAP, type Company, type EngineInputs, type IsoDate } from '@stratiq/engine';
import type { Db } from '@stratiq/db';

export interface EngineInputSource {
  /** The company's name, whether it is a test company, and the period its data covers. */
  company(companyId: string): Promise<{
    name: string;
    isTest: boolean;
    coveredFrom: IsoDate | null;
    dataAsOf: IsoDate | null;
  } | null>;
  /** Every row of one cleaned table for the company, with just these columns. */
  rows(table: string, columns: readonly string[], companyId: string): Promise<Record<string, unknown>[]>;
  /** The latest successful sync run of each source. */
  latestSyncRuns(companyId: string): Promise<{ source: string; id: string }[]>;
}

export interface LoadedInputs {
  inputs: EngineInputs;
  /** The sync runs read, `quickbooks:<id>,stripe:<id>`: the run's data version. */
  dataVersion: string;
}

/** For each cleaned table, every field any metric may read. A table no metric lists is never read. */
export function readableFields(): ReadonlyMap<string, readonly string[]> {
  const byTable = new Map<string, Set<string>>();
  for (const metric of Object.values(METRIC_MAP))
    for (const [table, fields] of Object.entries(metric.inputs)) {
      const set = byTable.get(table) ?? new Set<string>();
      for (const f of fields) set.add(f);
      byTable.set(table, set);
    }
  return new Map([...byTable].map(([table, fields]) => [table, [...fields].sort()]));
}

/** The company's engine inputs, or null when it has no data yet (nothing to run on). */
export async function loadEngineInputs(
  source: EngineInputSource,
  companyId: string,
): Promise<LoadedInputs | null> {
  const company = await source.company(companyId);
  if (!company || company.coveredFrom === null || company.dataAsOf === null) return null;

  const fields = readableFields();
  const inputs: Record<string, unknown> = {
    company: {
      company_id: companyId,
      name: company.name,
      currency: 'usd',
      is_test_company: company.isTest,
      covered_from: company.coveredFrom,
      data_as_of: company.dataAsOf,
    } satisfies Company,
  };
  for (const [key, table] of Object.entries(CANONICAL_FILES)) {
    const columns = fields.get(table);
    inputs[key] = columns ? await source.rows(table, columns, companyId) : [];
  }

  const runs = await source.latestSyncRuns(companyId);
  const dataVersion = [...runs]
    .sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0))
    .map((r) => `${r.source}:${r.id}`)
    .join(',');
  // Only the listed fields were read; the engine's guard (guardRows) refuses any other.
  return { inputs: inputs as unknown as EngineInputs, dataVersion };
}

const PAGE = 1000;

/** The loader's source on Postgres, with the server's own key. Supabase returns at most 1,000 rows a request. */
export function supabaseEngineInputSource(db: Db): EngineInputSource {
  return {
    async company(companyId) {
      const { data: row, error } = await db
        .from('companies')
        .select('name, is_test')
        .eq('id', companyId)
        .maybeSingle();
      if (error) throw new Error(`engine.load: the company could not be read (${error.code})`);
      if (!row) return null;
      const { data: coverage, error: coverageError } = await db
        .from('data_coverage')
        .select('covered_from, data_as_of')
        .eq('company_id', companyId)
        .maybeSingle();
      if (coverageError)
        throw new Error(`engine.load: the data coverage could not be read (${coverageError.code})`);
      return {
        name: row.name,
        isTest: row.is_test,
        coveredFrom: coverage?.covered_from ?? null,
        dataAsOf: coverage?.data_as_of ?? null,
      };
    },
    async rows(table, columns, companyId) {
      const out: Record<string, unknown>[] = [];
      for (let from = 0; ; from += PAGE) {
        // The table and columns come from the metric map, never from a request.
        const { data, error } = await db
          .from(table as 'qb_accounts')
          .select(columns.join(', '))
          .eq('company_id', companyId)
          .order('id')
          .range(from, from + PAGE - 1);
        if (error) throw new Error(`engine.load: ${table} could not be read (${error.code})`);
        const rows = (data ?? []) as unknown as Record<string, unknown>[];
        out.push(...rows);
        if (rows.length < PAGE) return out;
      }
    },
    async latestSyncRuns(companyId) {
      const out: { source: string; id: string }[] = [];
      for (const source of ['quickbooks', 'stripe'] as const) {
        const { data, error } = await db
          .from('sync_runs')
          .select('id')
          .eq('company_id', companyId)
          .eq('source', source)
          .eq('status', 'succeeded')
          .order('started_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw new Error(`engine.load: the ${source} sync runs could not be read (${error.code})`);
        if (data) out.push({ source, id: data.id });
      }
      return out;
    },
  };
}
