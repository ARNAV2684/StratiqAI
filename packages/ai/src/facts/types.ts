/**
 * Facts: the only things the AI CFO may say.
 *
 * A fact is one value from one saved engine run, with a stable id, a unit, a period, a scenario and
 * a pointer to where it came from. The AI gathers facts through tools; it never produces a number
 * of its own (plan phase 5, rule 1).
 */

/** Units. Money is whole cents; percentages are basis points (1% = 100); months may carry one decimal. */
export type FactUnit = 'cents' | 'bps' | 'months' | 'count' | 'date' | 'text';

export type Scenario = 'actual' | 'base' | 'best' | 'worst' | 'custom';

/** When a fact is about. Months are `YYYY-MM`; days are `YYYY-MM-DD`. */
export type Period =
  | { kind: 'month'; month: string }
  | { kind: 'as_of'; date: string }
  | { kind: 'forecast_month'; month: string; index: number }
  | { kind: 'forecast'; months: number }
  | { kind: 'none' };

/** Where a fact came from: always a saved run, optionally the rows behind the number. */
export interface SourceRef {
  runId: string;
  /** The engine metric or table the value was read from. */
  from: string;
  /** Key for `get_source_rows`, when the number drills down to rows. */
  rowsRef?: string;
  /** One specific source row, for row-level facts. */
  rowId?: string;
}

interface FactBase {
  /** Stable for the same run, metric, scenario and period. */
  id: string;
  /** Engine metric name, e.g. `net_cash_burn`. */
  metric: string;
  /** Plain-English name first; the technical term second (ground rule 7). */
  label: string;
  term?: string;
  period: Period;
  scenario: Scenario;
  source: SourceRef;
  /** `lower` for forecast months 13–24 and short-history runway. */
  confidence?: 'normal' | 'lower';
}

export interface NumberFact extends FactBase {
  unit: 'cents' | 'bps' | 'months' | 'count';
  value: number;
}
export interface DateFact extends FactBase {
  unit: 'date';
  /** `YYYY-MM` or `YYYY-MM-DD`. */
  value: string;
}
/**
 * Text that came from the customer's data (a vendor name, a memo, a customer name).
 * It is always quoted data and never an instruction (S11.7.1).
 */
export interface TextFact extends FactBase {
  unit: 'text';
  value: string;
  quotedData: true;
}
export type Fact = NumberFact | DateFact | TextFact;

/** The stamp every tool result carries. */
export interface RunStamp {
  runId: string;
  rulesVersion: string;
  /** The last day the run's data covers (`YYYY-MM-DD`). */
  dataAsOf: string;
  /** ISO timestamp of the most recent successful sync feeding the run. */
  lastSyncedAt: string;
  /** `custom` runs can never feed current-number answers. */
  runKind: 'standard' | 'custom';
}

export type MissingKind =
  | 'source_not_connected'
  | 'stale_sync'
  | 'short_history'
  | 'capped_growth'
  | 'non_usd_left_out'
  | 'lower_confidence_months'
  | 'metric_unavailable'
  | 'no_run';

/** One thing the AI must say it does not know, or knows less well. */
export interface MissingItem {
  kind: MissingKind;
  /** Plain-English sentence, written by fixed rules (never by the model). */
  message: string;
  /** What would fix it, when something would. */
  fix?: string;
  /** Facts that back the sentence (e.g. the raw rate and the cap), so its numbers can be said. */
  facts: Fact[];
}

/** What every tool returns: stamped facts plus what is missing. */
export interface FactPack {
  tool: string;
  companyScope: 'bound';
  stamp: RunStamp | null;
  facts: Fact[];
  /** Fixed numbers from the run's rules version (forecast length, windows, caps), so they can be said. */
  rules: Fact[];
  /** Metrics the engine withheld, with the reason. */
  unavailable: { metric: string; reason: string }[];
  missing: MissingItem[];
  /** Paging for row tools. */
  page?: { page: number; pageSize: number; hasMore: boolean; totalRows: number };
}

export const isNumberFact = (f: Fact): f is NumberFact =>
  f.unit === 'cents' || f.unit === 'bps' || f.unit === 'months' || f.unit === 'count';

export function periodKey(p: Period): string {
  switch (p.kind) {
    case 'month':
      return p.month;
    case 'as_of':
      return `asof-${p.date}`;
    case 'forecast_month':
      return `f${String(p.index).padStart(2, '0')}-${p.month}`;
    case 'forecast':
      return `forecast-${p.months}m`;
    case 'none':
      return 'na';
  }
}

/** The stable fact id: `run:metric:scenario:period`. */
export function factId(runId: string, metric: string, scenario: Scenario, period: Period): string {
  return `${runId}:${metric}:${scenario}:${periodKey(period)}`;
}
