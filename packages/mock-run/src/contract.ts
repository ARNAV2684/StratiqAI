/**
 * The saved-run contract (S2.2.6). Written down in plain English in `docs/engine/saved-run-contract.md`.
 *
 * A saved run is what the engine stores after every calculation (S8.4): one record about the run, and
 * its results flattened into rows of metric × period × scenario → value. Screens, Nova and emails read
 * numbers only from a saved run. They never calculate (rule 6, lesson E18).
 *
 * The result rows match the answer key's format (`docs/data/answer-key-format.md`) and the engine's
 * `ResultRow` on `parked/s8-engine-core`, so S8.4 can store the engine's output in this shape and S9
 * can swap the mock reader for the real one without changing a screen.
 */

/** How a value is stored. Money is integer cents; shares are basis points; growth rates are ppm. */
export type Unit = 'cents' | 'bp' | 'ppm' | 'count' | 'flag' | 'months_x100' | 'yyyymm' | 'unavailable';

export const UNITS: readonly Unit[] = [
  'cents',
  'bp',
  'ppm',
  'count',
  'flag',
  'months_x100',
  'yyyymm',
  'unavailable',
];

/** `''` for actuals, otherwise one of the three forecast cases (L13). Custom is chart-only and not saved here. */
export type Scenario = '' | 'base' | 'best' | 'worst';

/** The period every as-of figure (runway, available cash, checks) uses. */
export const AS_OF = 'as-of';

export interface ResultRow {
  /** The metric name; keyed metrics carry the key after a colon (`mrr_by_customer:Keystone Ops`). */
  metric: string;
  /** A month `YYYY-MM`, or `as-of`. */
  period: string;
  scenario: Scenario;
  /** An integer in `unit`, or null when the figure is unavailable (then `unit` is `unavailable`). */
  value: number | null;
  unit: Unit;
  /** The canonical row IDs behind the figure (S8.4.3). Empty in the mock run until S2.6.4 adds mock evidence. */
  sources: readonly string[];
}

/** What started a run. `mock` is the practice run that stands in until S9. */
export type RunTrigger = 'nightly' | 'custom_saved' | 'manual' | 'mock';

/** The run record (S8.4.1). */
export interface RunMeta {
  run_id: string;
  /** ISO timestamp, UTC. */
  created_at: string;
  trigger: RunTrigger;
  status: 'succeeded' | 'failed';
  /** The sync runs (or fixture set) the run read. */
  data_version: string;
  /** The version line of `docs/engine/rules.md`. */
  rules_version: string;
  assumptions_version: string;
  /** SHA-256 of the inputs. */
  input_hash: string;
  /** True only for the mock run. A screen may show a "practice numbers" mark from it. */
  is_mock: boolean;
}

export interface RunCompany {
  company_id: string;
  name: string;
  currency: 'usd';
  is_test_company: boolean;
  /** First day the data covers, `YYYY-MM-DD`. */
  covered_from: string;
  /** The last day the data covers ("data as of"), `YYYY-MM-DD`. */
  data_as_of: string;
}

export interface SavedRun {
  meta: RunMeta;
  company: RunCompany;
  results: readonly ResultRow[];
}

/** How screens get a run. The mock reader implements it now; S9 adds the real one (Supabase). */
export interface RunReader {
  /** The latest successful run for the company. */
  latest(companyId: string): Promise<SavedRun>;
}
