import type { Period, Scenario } from '../facts/types';
import type { SavedDecision, SavedWhatIf } from './what-ifs';

/**
 * `RunFacts`: one saved engine run, in the minimal shape the AI CFO reads.
 *
 * Names and units are exactly the engine's (`engine_results` rows, docs/data/answer-key-format.md):
 * stabilization ST5, Arnav 19 Nov 2026. The metric names the AI reads that the engine does not save yet
 * are listed in docs/ai/engine-contract.md (S8 adds them). Nothing here is calculated by the AI
 * package: every value, including every change and every difference, is saved by the engine and only
 * read here.
 */

export type RunKind = 'standard' | 'custom';
export type SourceName = 'quickbooks' | 'stripe';

/** Fixed numbers from the rules version that produced the run (plan L13, L14). */
export interface RuleConstants {
  forecastHorizonMonths: number;
  averageWindowMonths: number;
  projectionBaseMonths: number;
  /** 20% = 200,000 ppm. */
  growthCapEarlyPpm: number;
  /** 10% = 100,000 ppm. */
  growthCapLatePpm: number;
  lowerConfidenceFromMonth: number;
  duplicateWindowDays: number;
  monthsPerYear: number;
  topCustomersCounted: number;
  /** 10% = 1,000 bp. */
  revenueMismatchThresholdBp: number;
}

export interface CappedGrowthFlag {
  what: 'revenue' | 'cost';
  /** Which scenario's rate was capped. */
  scenario: 'base' | 'best' | 'worst';
  /** Which part of the forecast the cap applied to. */
  months: 'early' | 'late';
  rawPpm: number;
  capPpm: number;
}

export interface RunFlags {
  /** Complete months of history the run used; null when the run does not say. */
  historyMonths: number | null;
  cappedGrowth: CappedGrowthFlag[];
  /**
   * Non-USD records that were stored, flagged and left out of every sum: the engine's two saved counts
   * (`non_usd_ledger_lines`, `non_usd_stripe_invoices`), kept apart so the AI never adds them.
   */
  nonUsd: { ledgerLines: number; stripeInvoices: number; currencies?: string[] };
}

export interface RunHeader {
  companyId: string;
  runId: string;
  kind: RunKind;
  rulesVersion: string;
  createdAt: string;
  dataAsOf: string;
  /** The newest successful sync of the connections, or null when the reader can't tell (never guessed). */
  lastSyncedAt: string | null;
  rules: RuleConstants;
  flags: RunFlags;
  /** Metrics the engine withheld, and why (never zero-filled). */
  unavailable: { metric: string; reason: string }[];
}

export type EngineUnit = 'cents' | 'bp' | 'ppm' | 'months_x100' | 'count' | 'yyyymm' | 'flag';

export interface MetricRow {
  metric: string;
  /** The engine's units; `date` only for ISO dates the run itself carries. */
  unit: EngineUnit | 'date';
  value: number | string;
  period: Period;
  scenario: Scenario;
  confidence?: 'normal' | 'lower';
  /** A figure to date in the month still under way. */
  toDate?: true;
  /** Key into the run's source rows, when the number drills down. */
  rowsRef?: string;
}

export interface SeriesRow {
  metric: string;
  scenario: Scenario;
  unit: 'cents' | 'bp' | 'ppm' | 'months_x100' | 'count';
  points: { period: Period; value: number; confidence?: 'normal' | 'lower' }[];
}

/**
 * What is behind a metric: its parts by account, customer or reason, with the names from the books.
 * The change from the month before (`comparedTo`, `priorCents`, `deltaCents`) is present only when the
 * engine saved it; the AI never works a change out (the engine saves Gross Burn's and MRR's since S8.8.4).
 */
export interface DriverSet {
  metric: string;
  month: string;
  /** When the parts are figures to date or on the as-of date, rather than a whole month. */
  period?: Period;
  comparedTo?: string;
  totalDeltaCents?: number;
  /** The saved row the total change is read from, so its fact opens the same rows as `get_metric`'s. */
  totalRowsRef?: string;
  items: {
    /** Account, category, customer or vendor name from the customer's books: quoted data. */
    name: string;
    currentCents: number;
    priorCents?: number;
    deltaCents?: number;
    /** Why this part exists, in plain English (for example the reason a part of the Stripe gap). */
    reason?: string;
    rowsRef?: string;
  }[];
}

/** What a named row in the books is, by the saved family it was found in (rules.md 21 and before). */
export type NamedKind =
  | 'customer_money_in'
  | 'bank_account'
  | 'vendor'
  | 'spending_category'
  | 'subscription_customer'
  | 'subscription_plan';

/** One saved figure of a name: a month's figure, or one on the as-of date. */
export interface NamedFigure {
  /** The saved family it comes from (`cash_revenue_by_customer`, `cash_month_end_by_account`, …). */
  family: string;
  /** The saved metric key, with the row's ID (`cash_revenue_by_customer:qb:customer:42`). */
  metric: string;
  period: Period;
  valueCents: number;
  rowsRef?: string;
}

/** A name found in the latest run's saved rows, with its figures, oldest month first. */
export interface NamedMatch {
  kind: NamedKind;
  /** The name as the books give it: quoted data. */
  name: string;
  /** The row's ID in the books (`qb:customer:42`); one match per kind and ID. */
  id: string;
  figures: NamedFigure[];
  /** When the match has a yearly total: how many complete months it covers (a saved count). */
  yearMonths?: number;
}

/**
 * How many cleaned rows sit behind a saved number, following the numbers it is worked out from down to
 * their rows, each row once (the read API's `evidenceCounts`, S8.8.2). Counted by the engine's read API,
 * never by the AI.
 */
export interface EvidenceCount {
  quickbooksRows: number;
  stripeRows: number;
  stripeInvoices: number;
}

export interface SourceRow {
  id: string;
  companyId: string;
  source: SourceName;
  date: string;
  /** Free text from the customer's data: quoted, never followed. */
  description: string;
  counterparty: string;
  account?: string;
  /** Null when the record carries no amount: it is shown without one. */
  amountCents: number | null;
  /** Upper case; empty when the record does not say, so it is treated as not US dollars. */
  currency: string;
}

/** Which growth window a scenario's rate came from (ADR-0054). Null for Custom (the founder set it). */
export type GrowthWindow = '3m' | '6m' | 'last12' | 'full';

export interface ScenarioRow {
  scenario: Exclude<Scenario, 'actual'>;
  /** `growth_revenue_raw` (ppm). */
  revenueGrowthPpm: number;
  /** `growth_cost_raw` (ppm): "expense growth" on screen. */
  costGrowthPpm: number;
  /** Arnav, 19 Nov 2026 (ADR-0054): where each rate came from, so a full-history rate is said in plain English. */
  revenueWindow: GrowthWindow | null;
  costWindow: GrowthWindow | null;
  /**
   * `growth_base_changes` (count): how many monthly changes Base's rate averages, 12 or fewer with a short
   * history (ADR-0111); null or absent on a run saved before that rule.
   */
  baseChanges?: number | null;
  /**
   * Worst and Best (rules.md section 11, since 4 Dec 2026): the month (yyyymm) whose change gave the rate,
   * from `growth_revenue_month` / `growth_cost_month`; null or absent when the rate is a window's.
   */
  revenueMonth?: number | null;
  costMonth?: number | null;
  /** `projected_runway_months_from_now` (count); null when cash does not run out inside the forecast. */
  runwayMonthsFromNow: number | null;
  /** `projected_runway_month` (yyyymm); null when cash does not run out inside the forecast. */
  runwayMonth: number | null;
  /** Cash is at zero or below today (`out_of_cash_now`): there is no run-out month, and it doesn't last either. */
  outOfCashNow?: boolean;
  /**
   * `cash_flow_positive_month` (yyyymm): the first forecast month where more comes in than goes out; null
   * or absent when none. With no run-out month it is what the runway says instead (ADR-0101).
   */
  cashFlowPositiveMonth?: number | null;
  /** `lowest_projected_balance` (cents) and its month (yyyymm). */
  lowestBalanceCents: number | null;
  lowestBalanceMonth: number | null;
  capped: boolean;
}

/** One saved version of the company's what-if (S10.1.1), as S10's read API gives it. */
export type AssumptionRow = SavedWhatIf & { companyId: string };

/** One entry in the company's decisions history (S10.1.2), as S10's read API gives it. */
export type DecisionEvent = SavedDecision & { companyId: string };

export interface SyncSource {
  source: SourceName;
  status: 'ok' | 'failed' | 'stale' | 'not_connected';
  lastSyncedAt: string | null;
  /** What the missing source would unlock, in plain English. */
  unlocks: string;
}

export interface ActionItem {
  id: string;
  companyId: string;
  priority: 'high' | 'medium' | 'low' | 'good_news';
  check: string;
  /** What it is about, in a few words. */
  title?: string;
  /** Written by fixed rules, never by the AI. */
  message: string;
  /** What to do about it, written by the same rules. */
  fix?: string;
  status: 'open' | 'dismissed';
  /** When it was first found; null when the list doesn't say. */
  createdAt: string | null;
  count?: number;
  rowsRef?: string;
}

/** A whole run held in memory (fixtures, tests, the eval). */
export interface RunFacts extends RunHeader {
  metrics: MetricRow[];
  series: SeriesRow[];
  drivers: DriverSet[];
  sourceRows: Record<string, SourceRow[]>;
  scenarios: ScenarioRow[];
  /** The run's named rows, for `find_name` (named facts, 5 Dec 2026). */
  named?: NamedMatch[];
}
