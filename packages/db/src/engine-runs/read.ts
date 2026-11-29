/**
 * S8.7 · The engine's read API: what S9's dashboard, S10's scenarios and S11's AI CFO read. Read only.
 * Screens never calculate (rule 6): these functions look numbers up in a saved run and never work one
 * out.
 *
 * - S8.7.1: the latest run of a company; one number by metric and period; a series; Base, Best and
 *   Worst side by side; keyed numbers (by customer, plan, account or vendor) with their names.
 * - S8.7.2: the drill-down: from a number to the cleaned rows behind it, one page at a time (Arnav,
 *   30 Nov 2026: "One page at a time"), or to the numbers it is worked out from (`resultParents`).
 * - S8.7.3: every read names the run's company. On the server the database's policies decide anyway:
 *   the source uses the signed-in person's client, so a member only ever reads their own company
 *   (pgTAP `0017_engine_reads`).
 *
 * Where the rows come from is an `EngineReadSource`: `supabaseEngineReadSource` on the server, a
 * pretend one in tests.
 */
import { AS_OF, resultParents, type ResultKey, type Unit } from '@stratiq/engine';

/** A saved run (`engine_runs`). */
export interface EngineRunInfo {
  id: string;
  companyId: string;
  createdAt: string;
  trigger: string;
  status: 'succeeded' | 'failed';
  asOf: string | null;
  dataVersion: string;
  rulesVersion: string;
  assumptionsVersion: string;
  inputHash: string | null;
  resultCount: number;
}

/** One saved number (`engine_results`). */
export interface SavedResult {
  metric: string;
  period: string;
  scenario: string;
  value: number | null;
  unit: Unit;
  label: string;
}

export interface ResultFilter {
  metric?: string;
  /** Every metric starting with this (`expense_by_vendor:`). */
  metricPrefix?: string;
  period?: string;
  scenario?: string;
}

export interface EngineReadSource {
  /** The newest run of the company that succeeded, or null. */
  latestRun(companyId: string): Promise<EngineRunInfo | null>;
  results(companyId: string, runId: string, filter: ResultFilter): Promise<SavedResult[]>;
  /** One page of a result's source IDs and how many there are; null when it has none. */
  sourcePage(
    companyId: string,
    runId: string,
    key: ResultKey,
    offset: number,
    limit: number,
  ): Promise<{ total: number; ids: string[] } | null>;
  /** The company's cleaned rows of one table whose `column` is one of `ids`. */
  sourceRows(
    companyId: string,
    table: string,
    column: string,
    ids: readonly string[],
  ): Promise<Record<string, unknown>[]>;
}

export const SCENARIO_NAMES = ['base', 'best', 'worst'] as const;
export type ScenarioName = (typeof SCENARIO_NAMES)[number];

export async function latestRun(source: EngineReadSource, companyId: string): Promise<EngineRunInfo | null> {
  return source.latestRun(companyId);
}

/** One number, or null when the run has no such row. */
export async function resultFor(
  source: EngineReadSource,
  run: EngineRunInfo,
  metric: string,
  period: string,
  scenario = '',
): Promise<SavedResult | null> {
  const found = await source.results(run.companyId, run.id, { metric, period, scenario });
  return found[0] ?? null;
}

const byPeriod = (a: SavedResult, b: SavedResult) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0);

/** A metric month by month, oldest first; as-of figures are left out. */
export async function series(
  source: EngineReadSource,
  run: EngineRunInfo,
  metric: string,
  scenario = '',
): Promise<SavedResult[]> {
  const found = await source.results(run.companyId, run.id, { metric, scenario });
  return found.filter((r) => r.period !== AS_OF).sort(byPeriod);
}

/** Base, Best and Worst of one metric and period; null where the run has none. */
export async function scenarioValues(
  source: EngineReadSource,
  run: EngineRunInfo,
  metric: string,
  period: string,
): Promise<Record<ScenarioName, SavedResult | null>> {
  const found = await source.results(run.companyId, run.id, { metric, period });
  const pick = (s: ScenarioName) => found.find((r) => r.scenario === s) ?? null;
  return { base: pick('base'), best: pick('best'), worst: pick('worst') };
}

/** The forecast series of a metric for Base, Best and Worst, month by month. */
export async function scenarioSeries(
  source: EngineReadSource,
  run: EngineRunInfo,
  metric: string,
): Promise<Record<ScenarioName, SavedResult[]>> {
  const found = await source.results(run.companyId, run.id, { metric });
  const of = (s: ScenarioName) => found.filter((r) => r.scenario === s && r.period !== AS_OF).sort(byPeriod);
  return { base: of('base'), best: of('best'), worst: of('worst') };
}

/** A keyed family (`expense_by_vendor`) in one period: each row's key (its ID), name and value. */
export async function keyedResults(
  source: EngineReadSource,
  run: EngineRunInfo,
  family: string,
  period: string,
): Promise<(SavedResult & { key: string })[]> {
  const prefix = `${family}:`;
  const found = await source.results(run.companyId, run.id, { metricPrefix: prefix, period, scenario: '' });
  return found.map((r) => ({ ...r, key: r.metric.slice(prefix.length) }));
}

/**
 * Which cleaned table a source ID lives in, and the column to find it by. A look-alike or double refund
 * names a whole QuickBooks transaction (`qb:txn:…`): its ledger lines.
 */
export const SOURCE_TABLES: readonly { prefix: string; table: string; column: string }[] = [
  { prefix: 'qb:line:', table: 'qb_ledger_lines', column: 'id' },
  { prefix: 'qb:txn:', table: 'qb_ledger_lines', column: 'txn_id' },
  { prefix: 'qb:report:', table: 'qb_report_totals', column: 'id' },
  { prefix: 'qb:account:', table: 'qb_accounts', column: 'id' },
  { prefix: 'qb:vendor:', table: 'counterparties', column: 'id' },
  { prefix: 'qb:customer:', table: 'counterparties', column: 'id' },
  { prefix: 'stripe:il:', table: 'stripe_invoice_lines', column: 'id' },
  { prefix: 'stripe:invoice:', table: 'stripe_invoices', column: 'id' },
  { prefix: 'stripe:subscription:', table: 'stripe_subscriptions', column: 'id' },
  { prefix: 'stripe:refund:', table: 'stripe_refunds', column: 'id' },
  { prefix: 'stripe:charge:', table: 'stripe_charges', column: 'id' },
  { prefix: 'stripe:payout:', table: 'stripe_payouts', column: 'id' },
  { prefix: 'stripe:customer:', table: 'stripe_customers', column: 'id' },
  { prefix: 'stripe:price:', table: 'stripe_prices', column: 'id' },
  { prefix: 'stripe:product:', table: 'stripe_products', column: 'id' },
];

export function sourceTableOf(id: string): { table: string; column: string } | null {
  return SOURCE_TABLES.find((t) => id.startsWith(t.prefix)) ?? null;
}

export interface DrillDown {
  /** The number opened; null when the run has no such row (or it isn't the caller's). */
  result: SavedResult | null;
  /** The numbers it is worked out from, with their values (empty for a number read straight from rows). */
  parents: SavedResult[];
  sources: {
    total: number;
    page: number;
    pageSize: number;
    /** Each source ID on this page, its table, and its cleaned rows (a transaction has several). */
    rows: { id: string; table: string | null; rows: Record<string, unknown>[] }[];
  };
}

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 1000;

/** S8.7.2 · From a number to what is behind it: its parents, and one page of its source rows. */
export async function drillDown(
  source: EngineReadSource,
  run: EngineRunInfo,
  key: ResultKey,
  options: { page?: number; pageSize?: number } = {},
): Promise<DrillDown> {
  const page = Math.max(0, Math.floor(options.page ?? 0));
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(options.pageSize ?? DEFAULT_PAGE_SIZE)));
  const companyId = run.companyId;
  const empty: DrillDown = { result: null, parents: [], sources: { total: 0, page, pageSize, rows: [] } };

  const result = await resultFor(source, run, key.metric, key.period, key.scenario);
  if (result === null) return empty;

  // The run's months, read from the run itself: the complete months carry Income; MRR also has the
  // month under way.
  const income = await series(source, run, 'income');
  const mrr = await series(source, run, 'mrr');
  const complete = income.map((r) => r.period);
  const current = mrr.map((r) => r.period).find((p) => !complete.includes(p)) ?? null;
  const wanted = resultParents(key, { complete, current });
  const parents: SavedResult[] = [];
  for (const p of wanted) {
    const found = await resultFor(source, run, p.metric, p.period, p.scenario);
    if (found) parents.push(found);
  }

  const sourcePage = await source.sourcePage(companyId, run.id, key, page * pageSize, pageSize);
  const rows: DrillDown['sources']['rows'] = [];
  if (sourcePage) {
    // One read per table (and column) for the whole page.
    const wantedByTable = new Map<string, { table: string; column: string; ids: string[] }>();
    for (const id of sourcePage.ids) {
      const where = sourceTableOf(id);
      if (!where) continue;
      const tableKey = `${where.table}.${where.column}`;
      const group = wantedByTable.get(tableKey) ?? { ...where, ids: [] };
      group.ids.push(id);
      wantedByTable.set(tableKey, group);
    }
    const fetchedByTable = new Map<string, Record<string, unknown>[]>();
    for (const [tableKey, group] of wantedByTable)
      fetchedByTable.set(tableKey, await source.sourceRows(companyId, group.table, group.column, group.ids));
    for (const id of sourcePage.ids) {
      const where = sourceTableOf(id);
      const tableRows = where ? (fetchedByTable.get(`${where.table}.${where.column}`) ?? []) : [];
      rows.push({
        id,
        table: where?.table ?? null,
        rows: where ? tableRows.filter((r) => r[where.column] === id) : [],
      });
    }
  }
  return { result, parents, sources: { total: sourcePage?.total ?? 0, page, pageSize, rows } };
}
