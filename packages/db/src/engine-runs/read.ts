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
import {
  AS_OF,
  FIRST_YEAR_MONTHS,
  monthsApart,
  resultParents,
  SHORT_HISTORY_MONTHS,
  type ResultKey,
  type RunMonths,
  type Unit,
} from '@stratiq/engine';
import { onlyCompanyRows } from '../company-scope';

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
  /** Any of these metrics, in one read. A source may return more; callers keep only what they asked for. */
  metrics?: readonly string[];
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
  /** Every source ID behind any number of the run (repeats included), for the run's evidence totals. */
  runSourceIds(companyId: string, runId: string): Promise<string[]>;
  /**
   * The source IDs of every number of these metrics (all periods and scenarios), in one read. Optional: a
   * source without it is read one number at a time (`sourcePage`). Fix, 10 Dec 2026: a runway answer's
   * evidence read 366 numbers one after another, about 2 minutes from a laptop.
   */
  sourcesOfMetrics?(
    companyId: string,
    runId: string,
    metrics: readonly string[],
  ): Promise<{ key: ResultKey; ids: string[] }[]>;
}

export const SCENARIO_NAMES = ['base', 'best', 'worst'] as const;
export type ScenarioName = (typeof SCENARIO_NAMES)[number];

/**
 * The company's latest run. Every number is read by its run's id, so the run itself is checked here (SEC5.B):
 * one of another company stops the read.
 */
export async function latestRun(source: EngineReadSource, companyId: string): Promise<EngineRunInfo | null> {
  const run = await source.latestRun(companyId);
  if (run) onlyCompanyRows('latestEngineRun', companyId, [{ company_id: run.companyId }]);
  return run;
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

/** The run's months, read from the run itself: the complete months carry Income; MRR also has the month under way. */
export async function runMonths(source: EngineReadSource, run: EngineRunInfo): Promise<RunMonths> {
  const income = await series(source, run, 'income');
  const mrr = await series(source, run, 'mrr');
  const complete = income.map((r) => r.period);
  const current = mrr.map((r) => r.period).find((p) => !complete.includes(p)) ?? null;
  return { complete, current };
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

  const wanted = resultParents(key, await runMonths(source, run));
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

/**
 * S8.8.2 · How many cleaned rows sit behind a number or a run (rules.md section 20). A Stripe invoice line
 * counts as a Stripe row and, through the invoice it is on, towards the invoices. A transaction a
 * look-alike names whole (`qb:txn:…`) counts once.
 */
export interface EvidenceCounts {
  quickbooksRows: number;
  stripeRows: number;
  stripeInvoices: number;
}

const INVOICE_LINE = 'stripe:il:';
const INVOICE = 'stripe:invoice:';

async function countIds(
  source: EngineReadSource,
  companyId: string,
  ids: Iterable<string>,
): Promise<EvidenceCounts> {
  const distinct = new Set(ids);
  const invoices = new Set<string>();
  const lines: string[] = [];
  let quickbooksRows = 0;
  let stripeRows = 0;
  for (const id of distinct) {
    if (id.startsWith('qb:')) quickbooksRows += 1;
    else if (id.startsWith('stripe:')) stripeRows += 1;
    if (id.startsWith(INVOICE)) invoices.add(id);
    if (id.startsWith(INVOICE_LINE)) lines.push(id);
  }
  for (let i = 0; i < lines.length; i += MAX_PAGE_SIZE) {
    const found = await source.sourceRows(
      companyId,
      'stripe_invoice_lines',
      'id',
      lines.slice(i, i + MAX_PAGE_SIZE),
    );
    for (const line of found) if (typeof line.invoice_id === 'string') invoices.add(line.invoice_id);
  }
  return { quickbooksRows, stripeRows, stripeInvoices: invoices.size };
}

/** Every source ID of one result, all pages. */
async function allSourceIds(source: EngineReadSource, run: EngineRunInfo, key: ResultKey): Promise<string[]> {
  const ids: string[] = [];
  for (let offset = 0; ; offset += MAX_PAGE_SIZE) {
    const page = await source.sourcePage(run.companyId, run.id, key, offset, MAX_PAGE_SIZE);
    if (page === null) return ids;
    ids.push(...page.ids);
    if (page.ids.length < MAX_PAGE_SIZE || ids.length >= page.total) return ids;
  }
}

const keyName = (k: ResultKey) => `${k.metric}|${k.period}|${k.scenario}`;

/**
 * The rows behind one number, following its parent numbers down to their rows, each row once.
 *
 * Fix, 10 Dec 2026: the chain a number could reach is worked out in memory first (`resultParents` reads
 * nothing), then its metrics' saved numbers and source lists are read in one go each, instead of two reads
 * per number one after another. The walk itself is unchanged: a number the run doesn't have adds nothing
 * and leads nowhere.
 */
export async function evidenceCounts(
  source: EngineReadSource,
  run: EngineRunInfo,
  key: ResultKey,
): Promise<EvidenceCounts> {
  const months = await runMonths(source, run);
  const reachable = new Map<string, ResultKey>();
  const todo: ResultKey[] = [key];
  for (let k = todo.pop(); k; k = todo.pop()) {
    if (reachable.has(keyName(k))) continue;
    reachable.set(keyName(k), k);
    todo.push(...resultParents(k, months));
  }
  const metrics = [...new Set([...reachable.values()].map((k) => k.metric))];
  const saved = new Set((await source.results(run.companyId, run.id, { metrics })).map(keyName));
  const listed = source.sourcesOfMetrics
    ? new Map(
        (await source.sourcesOfMetrics(run.companyId, run.id, metrics)).map((s) => [keyName(s.key), s.ids]),
      )
    : null;

  const seen = new Set<string>();
  const ids = new Set<string>();
  const visit = async (k: ResultKey): Promise<void> => {
    const name = keyName(k);
    if (seen.has(name)) return;
    seen.add(name);
    if (!saved.has(name)) return;
    for (const id of listed ? (listed.get(name) ?? []) : await allSourceIds(source, run, k)) ids.add(id);
    for (const parent of resultParents(k, months)) await visit(parent);
  };
  await visit(key);
  return countIds(source, run.companyId, ids);
}

/** The rows behind every number of the run: the Home trust line's counts. */
export async function runEvidence(source: EngineReadSource, run: EngineRunInfo): Promise<EvidenceCounts> {
  return countIds(source, run.companyId, await source.runSourceIds(run.companyId, run.id));
}

/**
 * S8.8.3 · The honest state of one saved number (rules.md section 20). It changes no number; screens show
 * it beside the number (S2.6.1).
 */
export interface ResultStatus {
  state: 'final' | 'open_month' | 'estimated' | 'not_enough_history';
  /** A Base, Best or Worst figure. */
  forecast: boolean;
  /** For a forecast month: `standard` in months 1–12, `lower` in 13–24 or under 6 months of history. */
  confidence: 'standard' | 'lower' | null;
  /** The run's as-of date: the last day its data covers. */
  dataAsOf: string | null;
  /** The last successful sync the caller passed in. */
  syncedAt: string;
  /** That sync was more than 48 hours before `now` (ADR-0042; Arnav, 30 Nov 2026: "From the last sync"). */
  stale: boolean;
}

const STALE_AFTER_MS = 48 * 60 * 60 * 1000;
/** Rows saved per forecast month with scenario '' (S10 E0): about the forecast, not the month under way. */
const FORECAST_MONTH_FLAGS = ['forecast_lower_confidence'];
/** Numbers that are unavailable only when the history is too short for them. */
const NEEDS_HISTORY = [
  'mrr_churn_rate',
  'customer_churn_rate',
  'current_runway_average_net_cash_burn',
  'growth_revenue_window',
  'growth_cost_window',
];

export async function resultStatus(
  source: EngineReadSource,
  run: EngineRunInfo,
  key: ResultKey,
  options: {
    now: string;
    /** When the company's last successful sync finished (ISO), whoever reads the number knows it. */
    lastSyncedAt: string;
  },
): Promise<ResultStatus | null> {
  const result = await resultFor(source, run, key.metric, key.period, key.scenario);
  if (result === null) return null;
  const months = await runMonths(source, run);
  const historyMonths = months.complete.length;
  const shortHistory = historyMonths < SHORT_HISTORY_MONTHS;
  const forecast = key.scenario !== '';
  const base = key.metric.replace(/:.*$/, '');
  const stale = Date.parse(options.now) - Date.parse(options.lastSyncedAt) > STALE_AFTER_MS;

  let confidence: ResultStatus['confidence'] = null;
  let capped = false;
  if (forecast) {
    const flags = [
      ...(await source.results(run.companyId, run.id, {
        metric: 'forecast_revenue_capped',
        scenario: key.scenario,
      })),
      ...(await source.results(run.companyId, run.id, {
        metric: 'forecast_cost_capped',
        scenario: key.scenario,
      })),
    ];
    if (key.period === AS_OF) {
      capped = flags.some((f) => f.value === 1);
      confidence = shortHistory ? 'lower' : null;
    } else {
      capped = flags.some((f) => f.period === key.period && f.value === 1);
      // The engine saves each forecast month's confidence (S10 E0, `forecast_lower_confidence`); a run saved
      // before it falls back to the same rule (month 13 on, or under 6 months of history).
      const saved = await resultFor(source, run, 'forecast_lower_confidence', key.period, '');
      if (saved?.value === 1 || saved?.value === 0) confidence = saved.value === 1 ? 'lower' : 'standard';
      else {
        const last = months.complete.at(-1);
        const k = last === undefined ? 0 : monthsApart(last, key.period);
        confidence = shortHistory || k > FIRST_YEAR_MONTHS ? 'lower' : 'standard';
      }
    }
  }

  let state: ResultStatus['state'] = 'final';
  if (
    result.value === null &&
    (NEEDS_HISTORY.includes(base) ||
      ((base === 'current_runway_months' || base === 'runway_danger_cash') && historyMonths === 0))
  )
    state = 'not_enough_history';
  // A forecast month's flag shares its period with the month under way, but it isn't that month's figure.
  else if (!forecast && key.period === months.current && !FORECAST_MONTH_FLAGS.includes(base))
    state = 'open_month';
  else if (forecast && (shortHistory || capped)) state = 'estimated';

  return { state, forecast, confidence, dataAsOf: run.asOf, syncedAt: options.lastSyncedAt, stale };
}
