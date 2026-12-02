import 'server-only';
/**
 * S9 chunk E · The rows behind a number (S9.3.4), read on the server only.
 *
 * Both paths run the read API's own `drillDown` (`@stratiq/db/engine-runs`): the number, the numbers it is worked
 * out from, and one page of its cleaned source rows. Nothing is added up here (rule 6).
 * - The practice company (and the tour) read the practice run's numbers and the source rows the engine works out
 *   from the practice company's sample books (`@stratiq/mock-run/practice-sources`; Arnav, 30 Nov 2026: "The
 *   practice company's sample rows"). That file stays on the server.
 * - A real company reads its own latest run with the signed-in person's own client, so the database's policies
 *   decide what they can read: only their own company's rows ("Only your own company's rows").
 */
import {
  drillDown,
  latestRun,
  type DrillDown,
  type EngineReadSource,
  type EngineRunInfo,
  type SavedResult,
} from '@stratiq/db/engine-runs';
import { practiceRun } from '@stratiq/mock-run';
import { PRACTICE_SOURCE_ROWS, PRACTICE_SOURCES } from '@stratiq/mock-run/practice-sources';
import { displayRows, type DrillRow } from '@/lib/drill/table';
import { PRACTICE_CO_ID } from './company-run';

export interface DrillKey {
  metric: string;
  period: string;
  scenario: string;
}

export interface DrillOptions {
  page?: number;
  pageSize?: number;
}

const sourceKey = (k: DrillKey) => `${k.metric}|${k.period}|${k.scenario}`;

export const PRACTICE_RUN: EngineRunInfo = {
  id: practiceRun.meta.run_id,
  companyId: PRACTICE_CO_ID,
  createdAt: practiceRun.meta.created_at,
  trigger: 'manual',
  status: 'succeeded',
  asOf: practiceRun.company.data_as_of,
  dataVersion: practiceRun.meta.data_version,
  rulesVersion: practiceRun.meta.rules_version,
  assumptionsVersion: practiceRun.meta.assumptions_version,
  inputHash: practiceRun.meta.input_hash || null,
  resultCount: practiceRun.results.length,
};

const PRACTICE_RESULTS: SavedResult[] = practiceRun.results.map((r) => ({
  metric: r.metric,
  period: r.period,
  scenario: r.scenario,
  value: r.value,
  unit: r.unit,
  label: r.label,
}));

/**
 * The practice run and its sample rows, read like the database: one company, one run, nothing else. Nova's chat
 * reads it too, for the tour and the practice company (S11.4.1).
 */
export const practiceSource: EngineReadSource = {
  async latestRun(companyId) {
    return companyId === PRACTICE_CO_ID ? PRACTICE_RUN : null;
  },
  async results(companyId, runId, f) {
    if (companyId !== PRACTICE_CO_ID || runId !== PRACTICE_RUN.id) return [];
    return PRACTICE_RESULTS.filter(
      (r) =>
        (f.metric === undefined || r.metric === f.metric) &&
        (f.metricPrefix === undefined || r.metric.startsWith(f.metricPrefix)) &&
        (f.period === undefined || r.period === f.period) &&
        (f.scenario === undefined || r.scenario === f.scenario),
    );
  },
  async sourcePage(companyId, runId, key, offset, limit) {
    const ids =
      companyId === PRACTICE_CO_ID && runId === PRACTICE_RUN.id
        ? PRACTICE_SOURCES[sourceKey(key)]
        : undefined;
    return ids ? { total: ids.length, ids: ids.slice(offset, offset + limit) } : null;
  },
  async sourceRows(companyId, table, column, ids) {
    if (companyId !== PRACTICE_CO_ID) return [];
    const wanted = new Set(ids);
    return (PRACTICE_SOURCE_ROWS[table] ?? []).filter((r) => wanted.has(String(r[column])));
  },
  async runSourceIds(companyId, runId) {
    return companyId === PRACTICE_CO_ID && runId === PRACTICE_RUN.id
      ? Object.values(PRACTICE_SOURCES).flat()
      : [];
  },
};

/** The rows behind one of the practice run's numbers. */
export function practiceDrill(key: DrillKey, options: DrillOptions = {}): Promise<DrillDown> {
  return drillDown(practiceSource, PRACTICE_RUN, key, options);
}

/** The rows behind one of a company's numbers, from its latest successful run; null when it has none yet. */
export async function companyDrill(
  source: EngineReadSource,
  companyId: string,
  key: DrillKey,
  options: DrillOptions = {},
): Promise<DrillDown | null> {
  const run = await latestRun(source, companyId);
  return run ? drillDown(source, run, key, options) : null;
}

/** What the drawer and the full table get: the number, its parent numbers, and one page of its rows, readable. */
export interface DrillView {
  key: DrillKey;
  result: SavedResult | null;
  parents: SavedResult[];
  total: number;
  page: number;
  pageSize: number;
  rows: DrillRow[];
}

/** The rows behind a number, with each row's vendor or customer named (read from the same company's books). */
async function viewOf(
  source: EngineReadSource,
  run: EngineRunInfo,
  key: DrillKey,
  options: DrillOptions,
): Promise<DrillView> {
  const d = await drillDown(source, run, key, options);
  const all = d.sources.rows.flatMap((s) => s.rows);
  const ids = (field: string) => [
    ...new Set(all.map((r) => r[field]).filter((v): v is string => typeof v === 'string')),
  ];
  const vendors = ids('counterparty_id');
  const customers = ids('customer_id');
  const named = [
    ...(vendors.length ? await source.sourceRows(run.companyId, 'counterparties', 'id', vendors) : []),
    ...(customers.length ? await source.sourceRows(run.companyId, 'stripe_customers', 'id', customers) : []),
  ];
  const names = new Map(named.map((r) => [String(r.id), String(r.name ?? '')]));
  return {
    key,
    result: d.result,
    parents: d.parents,
    total: d.sources.total,
    page: d.sources.page,
    pageSize: d.sources.pageSize,
    rows: displayRows(d.sources.rows, names),
  };
}

export function practiceDrillView(key: DrillKey, options: DrillOptions = {}): Promise<DrillView> {
  return viewOf(practiceSource, PRACTICE_RUN, key, options);
}

export async function companyDrillView(
  source: EngineReadSource,
  companyId: string,
  key: DrillKey,
  options: DrillOptions = {},
): Promise<DrillView | null> {
  const run = await latestRun(source, companyId);
  return run ? viewOf(source, run, key, options) : null;
}

export type DrillTarget =
  { kind: 'practice' } | { kind: 'company'; companyId: string } | { kind: 'refused'; status: 401 | 403 };

/**
 * Whose rows a request reads. The tour (no sign-in) reads the practice rows only. Everything else needs a signed-in
 * member, and reads that member's own company, never a company named in the request.
 */
export function drillTarget(
  request: { practice: boolean },
  member: { companyId: string | null } | null,
): DrillTarget {
  if (request.practice) return { kind: 'practice' };
  if (!member) return { kind: 'refused', status: 401 };
  if (!member.companyId) return { kind: 'refused', status: 403 };
  return member.companyId === PRACTICE_CO_ID
    ? { kind: 'practice' }
    : { kind: 'company', companyId: member.companyId };
}
