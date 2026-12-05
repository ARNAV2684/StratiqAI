/**
 * S10.1.1, S10.1.2 · The what-if and decisions store: its row types and the lists the database checks
 * (migration `assumptions_and_decisions`, design docs/engine/assumptions.md), the rules a what-if keeps
 * (chunk C), Nova's prediction and the read API (S10.6.3, S10.4.2, chunk D). The save itself runs the
 * engine, so it lives with the run job (`packages/jobs/src/engine/save-what-if.ts`).
 */
import type { Database } from '../database.types';

type Tables = Database['public']['Tables'];

/** One saved version of a company's what-if choices. Never changed. */
export type AssumptionSetRow = Tables['assumption_sets']['Row'];
/** One entry in a company's decisions history. Never changed. */
export type DecisionEventRow = Tables['decision_events']['Row'];

/** The kinds of decision the history holds (`decision_events.kind`). */
export const DECISION_KINDS = ['assumptions_saved', 'item_dismissed', 'bank_account_confirmed'] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];

/** The what-if inputs a founder may change, by name: what `decision_events.changes` may list (never values). */
export const ASSUMPTION_INPUTS = [
  'revenue_growth',
  'cost_growth',
  'cap_first_year',
  'cap_second_year',
  'hires',
] as const;
export type AssumptionInput = (typeof ASSUMPTION_INPUTS)[number];

/** A hire line as the store keeps it (`assumption_sets.hires`): the engine's `HireLine`, in snake case. */
export interface StoredHireLine {
  people: number;
  monthly_cost_cents: number;
  /** `YYYY-MM`. */
  start_month: string;
}

/**
 * The only results a saved what-if line may hold (`engine_results.scenario = 'custom'`): the forecast's own
 * numbers, the ones Base, Best and Worst have, plus each month's hire cost. Never a card's number. The
 * database refuses any other (`engine_results_custom_forecast_only`); a test checks this list against it,
 * and another that it covers every forecast number the engine saves for Base.
 */
export const CUSTOM_RESULT_METRICS = [
  'growth_revenue_raw',
  'growth_cost_raw',
  'projected_runway_month',
  'projected_runway_months_from_now',
  'lowest_projected_balance',
  'lowest_projected_balance_month',
  'cash_flow_positive_month',
  'forecast_cash_revenue',
  'forecast_cash_burn',
  'forecast_net_burn',
  'forecast_ending_cash',
  'forecast_revenue_rate_used',
  'forecast_cost_rate_used',
  'forecast_revenue_capped',
  'forecast_cost_capped',
  'forecast_hire_cost',
  'projected_runway_status:runs_out',
  'projected_runway_status:more_than_24_months',
  'projected_runway_status:out_of_cash_now',
  // ADR-0101 (5 Dec 2026): cash never reaches zero and net burn turns negative.
  'projected_runway_status:cash_flow_positive',
] as const;
export type CustomResultMetric = (typeof CUSTOM_RESULT_METRICS)[number];

/** True when a saved what-if line may hold this metric. */
export function isCustomResultMetric(metric: string): metric is CustomResultMetric {
  return (CUSTOM_RESULT_METRICS as readonly string[]).includes(metric);
}

export * from './prediction';
export * from './reads';
export * from './rules';
export * from './trial';
