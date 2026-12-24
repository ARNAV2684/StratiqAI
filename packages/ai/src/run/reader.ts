import type { SavedOutcome } from '../memory/outcome';
import type { TrialHire, TrialOutcome } from './what-ifs';
import type { FactPack, Scenario } from '../facts/types';
import type {
  ActionItem,
  AssumptionRow,
  DecisionEvent,
  DriverSet,
  EvidenceCount,
  MetricRow,
  NamedMatch,
  RunFacts,
  RunHeader,
  RunKind,
  ScenarioRow,
  SeriesRow,
  SourceRow,
  SyncSource,
} from './types';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** A saved `yyyymm` (202710) in words: "October 2027". */
export const monthWords = (yyyymm: number): string =>
  `${MONTH_NAMES[(yyyymm % 100) - 1] ?? ''} ${Math.floor(yyyymm / 100)}`;

/**
 * Why a scenario has no run-out month: it lasts past the 24 forecast months, and may turn cash-flow
 * positive (ADR-0101). Never "never" (Anshuman's review, 23 Dec 2026). One wording for every reader, so
 * the practice run and the database say the same thing. Only Base follows past growth, so only Base says so.
 */
export const runwayPastForecast = (scenarioName: string, positiveBy: number | null = null): string =>
  `Cash lasts 24+ months in the ${scenarioName} scenario${scenarioName === 'Base' ? ' if past growth continues' : ''}${positiveBy !== null ? `, and it turns cash-flow positive by ${monthWords(positiveBy)}` : ''}.`;

/** Why a scenario has no run-out month when the bank is at zero or below today: never "24+ months". */
export const OUT_OF_CASH = 'Cash has already run out.';

/** Whether a tool's answer left this number out because cash has already run out. */
export const outOfCash = (pack: Pick<FactPack, 'unavailable'>, metric: string): boolean =>
  pack.unavailable.some((u) => u.metric === metric && u.reason === OUT_OF_CASH);

/**
 * Read-only access to saved runs and their neighbours (decisions, sync status, action items).
 *
 * This is the seam between `packages/ai` and the database. The Postgres adapter (database lane)
 * implements it over the engine read API (S8.7), the decisions read API (S10.4.2) and the action
 * items (S13), with every query going through RLS as the signed-in user. Every method takes the
 * company id; the toolset passes the one it was created with and nothing else.
 */
/** Something a reader can't give yet, in the founder's words, and when it arrives (for the docs). */
export interface NotYet {
  /** Plain English, said to the founder. Holds no numbers. */
  message: string;
  fix?: string;
  /** Which piece of work brings it (for the docs and tests; never shown). */
  arrives: string;
}

export interface RunReader {
  /**
   * Tools (by name) whose data this reader can't give yet, and the change from the month before when
   * it is not saved. A listed tool answers "not available yet" instead of reading.
   */
  readonly notAvailableYet?: Partial<Record<string, NotYet>>;
  latestRun(companyId: string, kind: RunKind): Promise<RunHeader | null>;
  metrics(
    companyId: string,
    runId: string,
    q: { metric: string; month?: string; scenario?: Scenario; includeChange?: boolean },
  ): Promise<MetricRow[]>;
  series(
    companyId: string,
    runId: string,
    q: { metric: string; scenario?: Scenario; fromMonth?: string; toMonth?: string },
  ): Promise<SeriesRow | null>;
  /** With `includeChange`, what moved the metric from the month before, when the engine saved it. */
  drivers(
    companyId: string,
    runId: string,
    q: { metric: string; month?: string; includeChange?: boolean },
  ): Promise<DriverSet | null>;
  sourceRows(
    companyId: string,
    runId: string,
    q: { rowsRef: string; page: number; pageSize: number },
  ): Promise<{ rows: SourceRow[]; totalRows: number }>;
  /**
   * The rows behind the number a fact's `rowsRef` names (S8.8.2), or null when the reader can't count
   * them. Optional: a reader without it gives answers no evidence line.
   */
  evidence?(companyId: string, runId: string, rowsRef: string): Promise<EvidenceCount | null>;
  /** Base, Best and Worst of a run, and its saved what-if line (scenario `custom`) when it has one. */
  scenarios(companyId: string, runId: string): Promise<ScenarioRow[]>;
  /** The saved versions of the company's what-if, newest first (S10.4.2). */
  assumptions(companyId: string, q: { limit: number }): Promise<AssumptionRow[]>;
  /**
   * Try a what-if on the latest saved run with the engine's own trial (S10's `trialRun`, S11.8.7), nothing
   * saved. Optional: without it the hire question is "not available yet".
   */
  tryWhatIf?(companyId: string, whatIf: { hires: TrialHire[] }): Promise<TrialOutcome>;
  /** The decisions history, newest first (S10.4.2). */
  decisions(companyId: string, q: { kind?: DecisionEvent['kind']; limit: number }): Promise<DecisionEvent[]>;
  /**
   * S12.8.2 · Each saved what-if's call against what happened since, newest first. Optional: without it
   * `get_decisions` gives no outcome facts.
   */
  decisionOutcomes?(
    companyId: string,
    q: { limit: number },
  ): Promise<(SavedOutcome & { companyId: string })[]>;
  syncStatus(companyId: string): Promise<SyncSource[]>;
  actionItems(companyId: string, q: { status?: ActionItem['status'] }): Promise<ActionItem[]>;
  /**
   * Named facts (5 Dec 2026) · every saved figure of a customer, bank account, vendor, spending category or
   * plan whose name matches (`matchesName`), at most `NAMED_MATCHES_MAX` names. Optional: without it
   * `find_name` says it can't look names up yet.
   */
  named?(
    companyId: string,
    runId: string,
    q: { name: string; fromMonth?: string; toMonth?: string },
  ): Promise<NamedMatch[]>;
}

/** At most this many names come back from one look-up, and at most this many months of each. */
export const NAMED_MATCHES_MAX = 5;
export const NAMED_MONTHS_MAX = 12;

const words = (s: string): string =>
  ` ${s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

/**
 * Whether a name in the books matches what the founder typed: the typed words, in order, at the start of
 * words in the name, case and punctuation ignored ("bayview" finds "Bayview Operating" and
 * "Bayview Members"; "view" finds neither). An empty query matches nothing.
 */
export function matchesName(name: string, query: string): boolean {
  const q = words(query).trim();
  return q.length > 0 && words(name).includes(` ${q}`);
}

export interface CompanyData {
  runs: RunFacts[];
  /** Saved what-if versions, newest first. */
  assumptions?: AssumptionRow[];
  decisions: DecisionEvent[];
  /** Each saved what-if's call against what happened since (S12.8.2), newest first. */
  outcomes?: (SavedOutcome & { companyId: string })[];
  sync: SyncSource[];
  actionItems: ActionItem[];
}

/** The month a row is about; an as-of row belongs to the month of its date (a figure to date). */
const monthOf = (row: MetricRow): string | undefined =>
  row.period.kind === 'month' || row.period.kind === 'forecast_month'
    ? row.period.month
    : row.period.kind === 'as_of'
      ? row.period.date.slice(0, 7)
      : undefined;

/**
 * The rows of one metric a `get_metric` call asks for: one month, or with no month the latest month of
 * each scenario plus anything that has no month. Shared by every reader so they answer alike.
 */
export function selectMetricRows(
  rows: MetricRow[],
  q: { metric: string; month?: string; scenario?: Scenario; includeChange?: boolean },
): MetricRow[] {
  const wanted = rows.filter((r) => {
    const isBase = r.metric === q.metric;
    const isChange = q.includeChange === true && r.metric.startsWith(`${q.metric}.`);
    if (!isBase && !isChange) return false;
    if (q.scenario && r.scenario !== q.scenario) return false;
    if (q.month && monthOf(r) !== undefined && monthOf(r) !== q.month) return false;
    return true;
  });
  if (q.month) return wanted;
  // No month asked for: the latest month of each metric, plus anything that has no month.
  const latest = new Map<string, string>();
  for (const r of wanted) {
    const m = monthOf(r);
    if (m && m > (latest.get(`${r.metric}|${r.scenario}`) ?? '')) latest.set(`${r.metric}|${r.scenario}`, m);
  }
  return wanted.filter((r) => {
    const m = monthOf(r);
    return m === undefined || m === latest.get(`${r.metric}|${r.scenario}`);
  });
}

/** In-memory `RunReader` for tests, the eval and local use without a database. */
export class InMemoryRunReader implements RunReader {
  private readonly byCompany = new Map<string, CompanyData>();

  constructor(companies: Record<string, CompanyData> = {}) {
    for (const [id, data] of Object.entries(companies)) this.byCompany.set(id, data);
  }

  set(companyId: string, data: CompanyData): void {
    this.byCompany.set(companyId, data);
  }

  private run(companyId: string, runId: string): RunFacts | undefined {
    return this.byCompany.get(companyId)?.runs.find((r) => r.runId === runId);
  }

  async latestRun(companyId: string, kind: RunKind): Promise<RunHeader | null> {
    const runs = (this.byCompany.get(companyId)?.runs ?? []).filter((r) => r.kind === kind);
    const latest = runs.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!latest) return null;
    const {
      companyId: id,
      runId,
      rulesVersion,
      createdAt,
      dataAsOf,
      lastSyncedAt,
      rules,
      flags,
      unavailable,
    } = latest;
    return {
      companyId: id,
      runId,
      kind,
      rulesVersion,
      createdAt,
      dataAsOf,
      lastSyncedAt,
      rules,
      flags,
      unavailable,
    };
  }

  async metrics(
    companyId: string,
    runId: string,
    q: { metric: string; month?: string; scenario?: Scenario; includeChange?: boolean },
  ): Promise<MetricRow[]> {
    return selectMetricRows(this.run(companyId, runId)?.metrics ?? [], q);
  }

  async series(
    companyId: string,
    runId: string,
    q: { metric: string; scenario?: Scenario; fromMonth?: string; toMonth?: string },
  ): Promise<SeriesRow | null> {
    const series = this.run(companyId, runId)?.series.find(
      (s) => s.metric === q.metric && (q.scenario === undefined || s.scenario === q.scenario),
    );
    if (!series) return null;
    const points = series.points.filter((p) => {
      const m = p.period.kind === 'month' || p.period.kind === 'forecast_month' ? p.period.month : '';
      return (!q.fromMonth || m >= q.fromMonth) && (!q.toMonth || m <= q.toMonth);
    });
    return { ...series, points };
  }

  async drivers(
    companyId: string,
    runId: string,
    q: { metric: string; month?: string },
  ): Promise<DriverSet | null> {
    const sets = (this.run(companyId, runId)?.drivers ?? []).filter(
      (d) => d.metric === q.metric && (!q.month || d.month === q.month),
    );
    return sets.toSorted((a, b) => b.month.localeCompare(a.month))[0] ?? null;
  }

  async sourceRows(
    companyId: string,
    runId: string,
    q: { rowsRef: string; page: number; pageSize: number },
  ): Promise<{ rows: SourceRow[]; totalRows: number }> {
    const all = this.run(companyId, runId)?.sourceRows[q.rowsRef] ?? [];
    const start = (q.page - 1) * q.pageSize;
    return { rows: all.slice(start, start + q.pageSize), totalRows: all.length };
  }

  async scenarios(companyId: string, runId: string): Promise<ScenarioRow[]> {
    return this.run(companyId, runId)?.scenarios ?? [];
  }

  async assumptions(companyId: string, q: { limit: number }): Promise<AssumptionRow[]> {
    return (this.byCompany.get(companyId)?.assumptions ?? [])
      .toSorted((a, b) => b.version - a.version)
      .slice(0, q.limit);
  }

  async decisions(
    companyId: string,
    q: { kind?: DecisionEvent['kind']; limit: number },
  ): Promise<DecisionEvent[]> {
    return (this.byCompany.get(companyId)?.decisions ?? [])
      .filter((d) => !q.kind || d.kind === q.kind)
      .toSorted((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, q.limit);
  }

  async decisionOutcomes(
    companyId: string,
    q: { limit: number },
  ): Promise<(SavedOutcome & { companyId: string })[]> {
    return (this.byCompany.get(companyId)?.outcomes ?? []).slice(0, q.limit);
  }

  async syncStatus(companyId: string): Promise<SyncSource[]> {
    return this.byCompany.get(companyId)?.sync ?? [];
  }

  async actionItems(companyId: string, q: { status?: ActionItem['status'] }): Promise<ActionItem[]> {
    return (this.byCompany.get(companyId)?.actionItems ?? []).filter(
      (a) => !q.status || a.status === q.status,
    );
  }

  async named(
    companyId: string,
    runId: string,
    q: { name: string; fromMonth?: string; toMonth?: string },
  ): Promise<NamedMatch[]> {
    const inRange = (m: string | undefined) =>
      m === undefined || ((!q.fromMonth || m >= q.fromMonth) && (!q.toMonth || m <= q.toMonth));
    return (this.run(companyId, runId)?.named ?? [])
      .filter((n) => matchesName(n.name, q.name))
      .slice(0, NAMED_MATCHES_MAX)
      .map((n) => ({
        ...n,
        figures: n.figures.filter((f) => inRange(f.period.kind === 'month' ? f.period.month : undefined)),
      }));
  }
}
