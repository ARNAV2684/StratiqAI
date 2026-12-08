/** Pure TypeScript metric rules. No I/O of any kind. See docs/engine/README.md. */
export const ENGINE_PACKAGE = '@stratiq/engine' as const;

export * from './guard';
export { METRIC_MAP, METRIC_MAP_RULES_VERSION, type MetricMapEntry } from './metric-map.generated';

// The engine core (S8.1–S8.2): one run over the canonical rows, and its flat result rows.
export { computeCore, RULES_VERSION, type CoreRun, type DriverChange, type Drivers } from './core';
export { coreResultRows, sortRows, AS_OF, type ResultRow, type Unit } from './result-rows';

// Where a number comes from (S8.7.2): the numbers a result is worked out from.
export { resultParents, type ResultKey, type RunMonths } from './lineage';
// The competitor-study facts (S8.8): insights, good news, AI and cloud spend, the track record.
export {
  AI_VENDOR_NAMES,
  CLOUD_VENDOR_NAMES,
  computeTrackRecord,
  spendGroup,
  withinTenPercent,
  type AiCloudMonth,
  type GoodNews,
  type GoodNewsItem,
  type GoodNewsKind,
  type Insight,
  type InsightArea,
  type Insights,
  type Mover,
  type SpendGroup,
  type TrackRecord,
  type TrackRecordCall,
} from './facts';
// Our numbers against Stripe's and QuickBooks' (S8.6).
export {
  STRIPE_MRR_GAP_REASONS,
  type RevenueCheckMonth,
  type RevenueCheckReason,
  type StripeMrrComparison,
  type StripeMrrGapPart,
  type StripeMrrGapReason,
} from './matching';

// Runway and the 24-month forecast (S8.3), on its own for the edge cases and inside every core run.
export {
  computeCustomForecast,
  computeForecast,
  FIRST_YEAR_MONTHS,
  MIN_FORECAST_MONTHS,
  SHORT_HISTORY_MONTHS,
  type CurrentRunway,
  type CustomForecast,
  type CustomInputs,
  type HireLine,
  type ForecastConfidence,
  type ForecastHistoryMonth,
  type ForecastInput,
  type ForecastMonth,
  type ForecastRun,
  type ForecastStart,
  type GrowthWindow,
  type MonthRate,
  type ProjectedRunway,
  type Scenario,
  type ScenarioName,
  type ScenarioRate,
  type WindowRates,
} from './forecast';
// The back-test (S8.5.3): the engine as of a past day against what happened since.
export {
  computeBacktest,
  type Backtest,
  type BacktestFigures,
  type BacktestMonth,
  type BacktestSummary,
} from './backtest';
// Calendar months, for readers of saved runs that need to count them (S8.8.3).
export { monthsApart } from './months';
export {
  healthBadge,
  HEALTH_GREEN_MONTHS,
  HEALTH_RED_MONTHS,
  type HealthBadge,
  type HealthBadgeInput,
  type HealthTone,
} from './health-badge';
// One saved month's MRR against any earlier one (8 Dec 2026).
export { mrrChange } from './screen-figures';
// The Visual Lab, "when to start raising" and "customers to break even" (the redesign, step 8, 9 Dec 2026).
export {
  burnMultiple,
  cashToLast,
  customerLayers,
  customersToBreakEven,
  leftSinceMidnight,
  MAP_COST_PCT,
  MAP_REVENUE_PCT,
  RAISE_MONTHS,
  revenueCover,
  runwayMap,
  spendingDay,
  startRaising,
  thousandFutures,
  type BurnMultiple,
  type BurnZone,
  type CustomerLayer,
  type CustomerMonth,
  type FutureMonth,
  type Futures,
  type RunwayMap,
  type SpendingDay,
} from './visual-lab';
export type * from './types';
export { CANONICAL_FILES } from './types';
