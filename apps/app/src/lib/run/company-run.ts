/**
 * S9 chunk A · Which saved run a company's screens read (S9.4.3, S9.5.1).
 *
 * - The practice company (`Practice Co`, its fixed ID only) keeps the practice run, the answer key row
 *   for row. Being a test company is not enough: Sandbox Co is a test company with real sandbox data.
 * - Any other company reads its own latest successful run through the read API (`@stratiq/db/engine-runs`).
 *   With none yet, it is "still reading your books": no numbers at all (Arnav, 30 Nov 2026).
 * - A real run is mapped onto the saved-run contract the screens already read (`@stratiq/mock-run`),
 *   row for row. Nothing is added up or worked out here (rule 6, lesson E18).
 *
 * Real runs don't save the run facts (tiles, insights, the trust line…) yet: that is S8.8, wired in
 * chunk G. Until then a real run carries an empty facts set, and each piece built on facts shows an
 * honest "not ready yet" (`hasRunFacts`).
 *
 * A failed latest update (S9 piece F, S9.5.1): with an any-status source, a failed run newer than the
 * last good one comes back as `failedAt` beside the last good run (or beside "still reading" when the
 * first load failed). Arnav, 1 Dec 2026: "Last good numbers + a note".
 */
import {
  aiCloudSpendFrom,
  failedUpdate,
  insightsFrom,
  type EngineReadSource,
  type EngineRunInfo,
  type RunAttemptSource,
  type SavedResult,
} from '@stratiq/db/engine-runs';
import {
  practiceRun,
  UNITS,
  type ResultRow,
  type RunFacts,
  type RunTrigger,
  type SavedRun,
  type Scenario,
} from '@stratiq/mock-run';

/** Practice Co, the seeded practice company (`supabase/seed.sql`, `scripts/fixtures/load-practice-company.mjs`). */
export const PRACTICE_CO_ID = '00000000-0000-4000-b000-000000000001';

export interface RunCompanyInput {
  id: string;
  name: string;
  /** `companies.is_test`: a test company, shown with the test banner (S9.1.5). */
  isTest: boolean;
}

/**
 * What a company's screens get: a saved run, or "still reading your books" with no numbers. `failedAt` is
 * when a newer update than the numbers shown failed (ISO time), when there is one.
 */
export type CompanyRun =
  { state: 'ready'; run: SavedRun; failedAt?: string } | { state: 'reading'; failedAt?: string };

export const isPracticeCompany = (companyId: string): boolean => companyId === PRACTICE_CO_ID;

export async function companyRun(
  source: EngineReadSource,
  company: RunCompanyInput,
  attempts?: RunAttemptSource,
): Promise<CompanyRun> {
  if (isPracticeCompany(company.id)) return { state: 'ready', run: practiceRun };
  const [info, newest] = await Promise.all([
    source.latestRun(company.id),
    // The failed-update note is extra: if its read fails, the numbers still show, without the note.
    attempts ? attempts.newestRun(company.id).catch(() => null) : Promise.resolve(null),
  ]);
  const failed = failedUpdate(newest, info);
  const failedAt = failed ? { failedAt: failed.createdAt } : {};
  if (!info) return { state: 'reading', ...failedAt };
  const rows = await source.results(company.id, info.id, {});
  return { state: 'ready', run: toSavedRun(info, rows, company), ...failedAt };
}

const SCENARIOS: readonly Scenario[] = ['', 'base', 'best', 'worst'];
/** A saved what-if's case (S10): left out of the run the screens read. */
const CUSTOM = 'custom';
const TRIGGERS: readonly RunTrigger[] = [
  'first_load',
  'nightly',
  'refresh',
  'webhook',
  'custom_saved',
  'manual',
];

function toSavedRun(info: EngineRunInfo, rows: readonly SavedResult[], company: RunCompanyInput): SavedRun {
  if (!TRIGGERS.includes(info.trigger as RunTrigger))
    throw new Error(`Run ${info.id} has trigger "${info.trigger}", which the screens don't know.`);
  return {
    meta: {
      run_id: info.id,
      created_at: info.createdAt,
      trigger: info.trigger as RunTrigger,
      status: info.status,
      data_version: info.dataVersion,
      rules_version: info.rulesVersion,
      assumptions_version: info.assumptionsVersion,
      input_hash: info.inputHash ?? '',
      is_mock: false,
    },
    company: {
      company_id: company.id,
      name: company.name,
      currency: 'usd',
      is_test_company: company.isTest,
      // Not saved with a run yet (left open on S9's page).
      covered_from: '',
      data_as_of: info.asOf ?? '',
    },
    // A saved what-if (S10) adds `custom` rows to every run. Cards, today's numbers, Base, Best and Worst
    // leave them out (docs/engine/assumptions.md); only S10's `customSeries` read returns them.
    results: rows.filter((r) => r.scenario !== CUSTOM).map(toResultRow),
    // S9 piece G: the engine's saved insights and AI and cloud spend, read as they were saved (rule 6). The
    // rest of a real run's facts (trust line, since yesterday, just landed, honest tags) are read in
    // `loadAppRun` (lib/run/real-facts.ts).
    facts: {
      ...emptyFacts(),
      insights: insightsFrom(rows),
      ai_cloud_spend: aiCloudSpendFrom(rows),
      runway_danger_cents: dangerLine(rows),
    },
  };
}

/**
 * The runway danger line (S9.6.6): the engine's saved `runway_danger_cash` (S10 E0), looked up as saved. None when
 * the company isn't burning cash (saved as unavailable) or the run is older than the figure.
 */
export function dangerLine(
  rows: readonly { metric: string; period: string; scenario: string; value: number | null }[],
): number | null {
  const row = rows.find(
    (r) => r.metric === 'runway_danger_cash' && r.period === 'as-of' && r.scenario === '',
  );
  return row?.value !== null && row?.value !== undefined && row.value > 0 ? row.value : null;
}

function toResultRow(r: SavedResult): ResultRow {
  if (!SCENARIOS.includes(r.scenario as Scenario))
    throw new Error(
      `Result ${r.metric} ${r.period} has scenario "${r.scenario}", which the screens don't know.`,
    );
  if (!UNITS.includes(r.unit)) throw new Error(`Result ${r.metric} ${r.period} has unit "${r.unit}".`);
  return {
    metric: r.metric,
    period: r.period,
    scenario: r.scenario as Scenario,
    value: r.value,
    unit: r.unit,
    // The drill-down reads its rows from the read API (chunk E), not from the run.
    sources: [],
    label: r.label,
  };
}

/** The facts of a real run until S8.8 saves them: nothing, counted as nothing. Never the practice facts. */
export function emptyFacts(): RunFacts {
  return {
    is_mock: false,
    trust: { synced_at: '', rows_matched: 0, checks_passed: 0, need_you: 0, fine: 0 },
    tiles: {},
    insights: [],
    landed: [],
    ai_cloud_spend: [],
    actions: [],
    memories: [],
    track_record: { label: '', hits: 0, calls: 0, items: [] },
    what_ifs: [],
    runway_danger_cents: null,
    reading: {
      invoices_read: 0,
      customers_found: 0,
      accounts_mapped: 0,
      ledger_lines: 0,
      months_loaded: 0,
      checks_passed: 0,
    },
  };
}

/**
 * Whether the run carries the facts the competitor-study pieces read (tiles, insights, the trust line,
 * Action required, the danger line…). Only the practice run does until chunk G wires S8.8's facts.
 */
export const hasRunFacts = (run: SavedRun): boolean => run.facts.is_mock;
