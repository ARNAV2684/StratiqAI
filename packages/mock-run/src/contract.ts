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
  /**
   * The metric name. A keyed metric carries, after the first colon, the ID of the row it is about, which
   * never repeats (`mrr_by_customer:stripe:customer:cus_…`, `expense_by_vendor:qb:vendor:56`,
   * `expense_by_vendor:none` for "no vendor"). Arnav, 29 Nov 2026: "By ID, name shown".
   */
  metric: string;
  /** A month `YYYY-MM`, or `as-of`. */
  period: string;
  scenario: Scenario;
  /** An integer in `unit`, or null when the figure is unavailable (then `unit` is `unavailable`). */
  value: number | null;
  unit: Unit;
  /** The canonical row IDs behind the figure (S8.4.3). Empty in the mock run until S2.6.4 adds mock evidence. */
  sources: readonly string[];
  /** The name a screen shows for a keyed metric (the customer, plan, account or vendor); empty otherwise. */
  label: string;
}

/**
 * What started a run: a sync (`first_load`, `nightly`, `refresh` for "Refresh now"; S8.4.4), a change
 * Stripe or QuickBooks sent during the day (`webhook`, S8 chunk E), a saved Custom change (S10), by
 * hand, or `mock` for the practice run that stands in until S9.
 */
export type RunTrigger =
  'first_load' | 'nightly' | 'refresh' | 'webhook' | 'custom_saved' | 'manual' | 'mock';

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
  /** The facts the screens need beyond single results (S8.8). The practice run carries mock facts. */
  facts: RunFacts;
}

// ---------------------------------------------------------------------------------------------------------------
// Run facts (S8.8). Each is worked out by the engine (S8) and saved with the run, so a screen only shows it.
// Money is cents, shares are basis points, months are `YYYY-MM`, like the result rows.
// ---------------------------------------------------------------------------------------------------------------

/** Where a figure comes from, for the source chip (S2.6.4). */
export interface SourceChip {
  source: 'quickbooks' | 'stripe' | 'both';
  /** How many source rows sit behind the figure (S8.8.2). */
  rows: number;
}

/** The honest state of a figure (S2.6.1, S8.8.3). */
export type HonestState = 'final' | 'open_month' | 'estimated' | 'withheld' | 'not_enough_history';

/** A metric tile (S2.6.2): the value, the previous period and the change, all from the run. */
export interface TileFact {
  metric: string;
  label: string;
  /** One plain sentence about the tile ("Cash in the bank at the end of October"). */
  plain: string;
  period: string;
  value: number | null;
  unit: Unit;
  previous_period: string | null;
  previous_value: number | null;
  /** value − previous_value, in `unit`. */
  change: number | null;
  /** The change as a share of the previous value, in bp. */
  change_bp: number | null;
  /** True when a rise is good news (cash, MRR), false when it isn't (burn). */
  up_is_good: boolean;
  source: SourceChip;
  state: HonestState;
  state_reason?: string;
  /** The last 12 values, oldest first, for the sparkline. */
  series: number[];
  /** "Show the math" lines, in words. */
  math: string[];
}

/** One mover inside an insight (S2.6.5, S8.8.4). */
export interface MoverFact {
  name: string;
  kind: 'vendor' | 'customer' | 'category';
  current: number;
  previous: number;
  change: number;
  change_bp: number | null;
}

/** An insight written as sentences: an area's total change, then its top movers (S2.6.5). */
export interface InsightFact {
  area: 'spending' | 'revenue';
  period: string;
  previous_period: string;
  total: number;
  previous_total: number;
  change: number;
  change_bp: number | null;
  movers: MoverFact[];
  /** The newest month isn't closed yet, so this may change. */
  in_flight: boolean;
}

/** The Home trust line (S2.6.3, S8.8.2). */
export interface TrustFact {
  synced_at: string;
  rows_matched: number;
  checks_passed: number;
  need_you: number;
  fine: number;
}

/** A payment that just landed (S2.6.6). */
export interface LandedFact {
  /** The stored row's ID, on a real run (S9.6.4): two rows can share a day and a name. */
  id?: string;
  date: string;
  name: string;
  amount: number;
  direction: 'in' | 'out';
  source: 'quickbooks' | 'stripe';
}

/** A vendor in the "AI and cloud spend" group (S2.6.9, S8.8.6). */
export interface VendorSpendFact {
  vendor: string;
  group: 'ai' | 'cloud';
  /** Monthly spend, oldest first, with its months. */
  months: string[];
  amounts: number[];
}

/** An item in Action required (S2.6.16, S13). */
export interface ActionFact {
  id: string;
  priority: 'high' | 'medium' | 'low';
  kind: 'problem' | 'good_news';
  title: string;
  amount: number | null;
  why: string;
  next_step: string;
  /** The one read-only action offered. */
  action: 'ask_nova' | 'send_to_accountant' | 'mark_reviewed';
  /** The question passed to Nova when the action is "Ask Nova". */
  question?: string;
}

/** Where an alert's "look at it" goes: a page of the app, or the records behind a saved number. */
export type AlertView =
  | { kind: 'page'; page: 'connections' | 'cash' | 'forecast' | 'revenue' }
  | { kind: 'records'; metric: string; period: string; scenario: Scenario };

/** An open item from the checks on a real company's books (`action_items`, S13), as it was saved. */
export interface AlertFact {
  id: string;
  /** The check that raised it (docs/engine/checks.md). */
  rule: string;
  priority: 'high' | 'medium' | 'low' | 'good_news';
  title: string;
  message: string;
  fix: string;
  view: AlertView | null;
}

/** A memory (S2.6.17, S12). */
export interface MemoryFact {
  id: string;
  decided_on: string;
  decision: string;
  reason: string;
  prediction: string;
  outcome: string | null;
  origin: 'you_told_me' | 'nova_found' | 'you_confirmed';
}

/** Nova's track record from the back-test (S2.6.18, S8.8.1). */
export interface TrackRecordFact {
  /** "Runway calls within one month". */
  label: string;
  hits: number;
  calls: number;
  items: { as_of: string; called_month: string; actual_month: string | null; hit: boolean | null }[];
}

/** A precomputed hire what-if on the base case (S2.6.22, L19). Custom what-ifs come from the engine in S10. */
export interface HireWhatIf {
  people: number;
  cost_each: number;
  start_month: string;
  /** The month cash reaches zero with the hires, or null when it lasts the 24 months. */
  runway_month: string | null;
  months_from_now: number | null;
  /** Ending cash per forecast month with the hires, for the chart. */
  ending_cash: number[];
  /** The base case's months from now, and the change the hires make (negative: fewer months). */
  base_months_from_now: number;
  change_months: number | null;
  /** The runway waterfall (S2.6.15): today, the hire step, the result, in months × 100. */
  waterfall: { label: string; from: number; to: number; kind: 'total' | 'up' | 'down'; text: string }[];
}

export interface RunFacts {
  /** True for the practice run's facts: worked out by a script standing in for S8.8, not by the engine. */
  is_mock: boolean;
  trust: TrustFact;
  tiles: Record<string, TileFact>;
  insights: InsightFact[];
  landed: LandedFact[];
  ai_cloud_spend: VendorSpendFact[];
  actions: ActionFact[];
  memories: MemoryFact[];
  track_record: TrackRecordFact;
  what_ifs: HireWhatIf[];
  /**
   * The "3 months of runway" line for the runway chart (S2.6.8, S9.6.6): the engine's saved `runway_danger_cash`
   * (3 × the 6-month average Net Cash Burn), or null when the company isn't burning cash or the run doesn't save it.
   */
  runway_danger_cents: number | null;
  /** What the first load read, for onboarding's "Reading your books" counters (S2.6.19, S4.6.1). */
  reading: ReadingFact;
  /**
   * S9 piece G, real runs only (the practice run leaves them out):
   * - `evidence`: the rows behind the run, from the read API's `runEvidence` (the trust line, S9.6.2);
   * - `since`: the company's two newest runs compared ("since yesterday", S9.2.1); null when there's one run;
   * - `statuses`: the honest state of the screens' figures that aren't final, keyed by `statusKey` (S9.6.1).
   */
  evidence?: EvidenceFact;
  since?: SinceFact | null;
  statuses?: Record<string, HonestState>;
  /** True when "just landed" couldn't be read: the panel is left out rather than saying nothing landed. */
  landed_unread?: boolean;
  /**
   * The redesign, step 7, real runs only: the open items of the checks on the books, most urgent first. Left
   * out when they couldn't be read, so a screen never says "nothing needs you" by mistake.
   */
  alerts?: AlertFact[];
}

/** The rows a real run is worked out from (S8.8.2), for the trust line. */
export interface EvidenceFact {
  quickbooks_rows: number;
  stripe_rows: number;
  stripe_invoices: number;
  /** The newest finished sync (ISO), or '' when none. */
  synced_at: string;
}

/** One change between the company's two newest runs (S9.2.1). */
export interface SinceChangeFact {
  metric: 'available_cash' | 'projected_runway_months_from_now' | 'net_cash_burn' | 'mrr';
  period: string;
  unit: 'cents' | 'count';
  before: number | null;
  after: number | null;
  change: number | null;
}

/** "Since yesterday" (S9.2.1): the earlier run's dates and the biggest changes, at most three. */
export interface SinceFact {
  /** The earlier run's day in the company's time zone, as words: "yesterday", "earlier today" or "Thu, 26 Nov 2026". */
  previous_when: string;
  previous_as_of: string | null;
  previous_created_at: string;
  changes: SinceChangeFact[];
}

/** The key of a figure in `RunFacts.statuses`. */
export const statusKey = (metric: string, period: string, scenario = ''): string =>
  `${metric}|${period}|${scenario}`;

/** Counts from the first 24-month load (S4.6.1). */
export interface ReadingFact {
  invoices_read: number;
  customers_found: number;
  accounts_mapped: number;
  ledger_lines: number;
  months_loaded: number;
  checks_passed: number;
}

/** How screens get a run. The mock reader implements it now; S9 adds the real one (Supabase). */
export interface RunReader {
  /** The latest successful run for the company. */
  latest(companyId: string): Promise<SavedRun>;
}
