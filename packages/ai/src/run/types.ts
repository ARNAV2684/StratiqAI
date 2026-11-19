import type { Period, Scenario } from '../facts/types';

/**
 * `RunFacts`: one saved engine run, in the minimal shape the AI CFO reads.
 *
 * The engine lane owns the real run output. Until its types are on `main`, this is our own shape;
 * `fromEngineRun` (see docs/ai/wiring.md) will map the engine's output onto it. Nothing here is
 * calculated by the AI package: every value, including every change and every difference, is
 * saved by the engine and only read here.
 */

export type RunKind = 'standard' | 'custom';
export type SourceName = 'quickbooks' | 'stripe';

/** Fixed numbers from the rules version that produced the run (plan L13, L14). */
export interface RuleConstants {
  forecastHorizonMonths: number;
  averageWindowMonths: number;
  projectionBaseMonths: number;
  growthCapEarlyBps: number;
  growthCapLateBps: number;
  lowerConfidenceFromMonth: number;
  duplicateWindowDays: number;
  monthsPerYear: number;
  topCustomersCounted: number;
  recurringMinActiveMonths: number;
  revenueMismatchThresholdBps: number;
}

export interface CappedGrowthFlag {
  what: 'revenue' | 'burn';
  /** Which part of the forecast the cap applied to. */
  months: 'early' | 'late';
  rawBps: number;
  capBps: number;
}

export interface RunFlags {
  /** Complete months of history the run used. */
  historyMonths: number;
  cappedGrowth: CappedGrowthFlag[];
  /** Non-USD rows that were stored, flagged and left out of every sum. */
  nonUsd: { rows: number; currencies: string[] };
}

export interface RunHeader {
  companyId: string;
  runId: string;
  kind: RunKind;
  rulesVersion: string;
  createdAt: string;
  dataAsOf: string;
  lastSyncedAt: string;
  rules: RuleConstants;
  flags: RunFlags;
  /** Metrics the engine withheld, and why (never zero-filled). */
  unavailable: { metric: string; reason: string }[];
}

export interface MetricRow {
  metric: string;
  unit: 'cents' | 'bps' | 'months' | 'count' | 'date';
  value: number | string;
  period: Period;
  scenario: Scenario;
  confidence?: 'normal' | 'lower';
  /** Key into the run's source rows, when the number drills down. */
  rowsRef?: string;
}

export interface SeriesRow {
  metric: string;
  scenario: Scenario;
  unit: 'cents' | 'bps' | 'months' | 'count';
  points: { period: Period; value: number; confidence?: 'normal' | 'lower' }[];
}

/** What moved a metric between two months, ranked by the engine. Names come from the books. */
export interface DriverSet {
  metric: string;
  month: string;
  comparedTo: string;
  totalDeltaCents: number;
  items: {
    /** Account or category name from the customer's books: quoted data. */
    name: string;
    currentCents: number;
    priorCents: number;
    deltaCents: number;
    rowsRef?: string;
  }[];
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
  amountCents: number;
  currency: string;
}

export interface ScenarioRow {
  scenario: Exclude<Scenario, 'actual'>;
  revenueGrowthBps: number;
  burnGrowthBps: number;
  /** Null when cash does not run out inside the forecast. */
  runwayMonths: number | null;
  cashOutMonth: string | null;
  /** Shown when cash does not run out inside the forecast. */
  lowestBalanceCents: number | null;
  capped: boolean;
}

export interface AssumptionRow {
  id: string;
  /** `revenue_growth`, `expense_growth`, `growth_cap_early`, `growth_cap_late`. */
  name: string;
  valueBps: number;
  version: number;
  /** The founder's reason: quoted data. */
  reason: string;
  author: string;
  savedAt: string;
}

export interface DecisionEvent {
  id: string;
  companyId: string;
  kind: 'assumption_saved' | 'action_dismissed' | 'bank_account_confirmed' | 'source_connected';
  at: string;
  /** Written by fixed rules. */
  summary: string;
  /** The founder's own words: quoted data. */
  reason?: string;
  author: string;
  amountCents?: number;
  valueBps?: number;
  runId?: string;
}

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
  priority: 'high' | 'medium' | 'low';
  check: string;
  /** Written by fixed rules, never by the AI. */
  message: string;
  status: 'open' | 'dismissed';
  createdAt: string;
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
  assumptions: AssumptionRow[];
}
