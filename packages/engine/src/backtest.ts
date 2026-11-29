/**
 * The back-test (S8.5.3, docs/engine/backtest.md): run the engine as of a past day, then compare its
 * forecast with what really happened in the months that have finished since. Pure: it runs the engine
 * twice on the same rows (rows dated after a run's as-of date do not exist for that run) and compares.
 *
 * Arnav, 29 Nov 2026: "Cash, money in, money out": month-end cash, Cash Revenue and Cash Burn, for
 * Base, Best and Worst, and whether reality stayed between Worst and Best.
 */
import { computeCore } from './core';
import { SCENARIOS, type ProjectedRunway, type ScenarioName } from './forecast';
import { meanRound, mulDivRound, BP } from './money';
import type { EngineInputs, IsoDate, IsoMonth } from './types';

/** One month's cash figures, in cents. */
export interface BacktestFigures {
  /** Money in: Cash Revenue (a full-month figure). */
  cashRevenue: number;
  /** Money out: Cash Burn (a full-month figure). */
  cashBurn: number;
  /** Cash at the month's end. */
  endingCash: number;
}

export interface BacktestMonth {
  /** The forecast month's number in the past run (1 = the first month after its last finished one). */
  k: number;
  month: IsoMonth;
  /** What really happened, from the run as of today. */
  actual: BacktestFigures;
  /** What each scenario of the past run said. */
  forecast: Record<ScenarioName, BacktestFigures>;
  /** Real month-end cash was between Worst's and Best's (both included). */
  withinRange: boolean;
}

/** How far one scenario was from reality over the months compared. */
export interface BacktestSummary {
  /** The mean of each month's |forecast − actual| ÷ |actual|, in basis points; null when every actual was zero. */
  cashRevenueErrorBp: number | null;
  cashBurnErrorBp: number | null;
  endingCashErrorBp: number | null;
  /** The mean of each month's |forecast − actual| month-end cash, in cents. */
  meanEndingCashGapCents: number;
}

export interface Backtest {
  pastAsOf: IsoDate;
  asOf: IsoDate;
  /** The forecast months that have finished by the as-of date, oldest first. */
  months: BacktestMonth[];
  monthsWithinRange: number;
  /** Null when there is no month to compare. */
  summary: Record<ScenarioName, BacktestSummary> | null;
  /** Projected runway as the past run saw it, and as today's run sees it. */
  projectedRunway: {
    then: Record<ScenarioName, ProjectedRunway>;
    now: Record<ScenarioName, ProjectedRunway>;
  } | null;
}

const errorBp = (forecast: number, actual: number): number | null =>
  actual === 0 ? null : mulDivRound(Math.abs(forecast - actual), BP, Math.abs(actual));

function meanOf(values: readonly (number | null)[]): number | null {
  return meanRound(values.filter((v): v is number => v !== null));
}

export function computeBacktest(
  inputs: EngineInputs,
  options: { pastAsOf: IsoDate; asOf: IsoDate },
): Backtest {
  const { pastAsOf, asOf } = options;
  const past = computeCore(inputs, { asOf: pastAsOf });
  const now = computeCore(inputs, { asOf });
  const finished = new Set(now.months.complete);
  const scenarios = past.forecast.scenarios;

  const months: BacktestMonth[] = [];
  if (scenarios !== null)
    for (const base of scenarios.base.months) {
      if (!finished.has(base.month)) continue;
      const forecast = Object.fromEntries(
        SCENARIOS.map((s) => {
          const m = scenarios[s].months[base.k - 1]!;
          return [s, { cashRevenue: m.cashRevenue, cashBurn: m.cashBurn, endingCash: m.endingCash }];
        }),
      ) as Record<ScenarioName, BacktestFigures>;
      const burns = now.burns[base.month]!;
      const actual: BacktestFigures = {
        cashRevenue: burns.cashRevenue.value,
        cashBurn: burns.cashBurn.value,
        endingCash: now.cash.monthEnd[base.month]!.value,
      };
      const low = Math.min(forecast.worst.endingCash, forecast.best.endingCash);
      const high = Math.max(forecast.worst.endingCash, forecast.best.endingCash);
      months.push({
        k: base.k,
        month: base.month,
        actual,
        forecast,
        withinRange: actual.endingCash >= low && actual.endingCash <= high,
      });
    }

  const summary =
    months.length === 0
      ? null
      : (Object.fromEntries(
          SCENARIOS.map((s) => [
            s,
            {
              cashRevenueErrorBp: meanOf(
                months.map((m) => errorBp(m.forecast[s].cashRevenue, m.actual.cashRevenue)),
              ),
              cashBurnErrorBp: meanOf(months.map((m) => errorBp(m.forecast[s].cashBurn, m.actual.cashBurn))),
              endingCashErrorBp: meanOf(
                months.map((m) => errorBp(m.forecast[s].endingCash, m.actual.endingCash)),
              ),
              meanEndingCashGapCents: meanRound(
                months.map((m) => Math.abs(m.forecast[s].endingCash - m.actual.endingCash)),
              )!,
            },
          ]),
        ) as Record<ScenarioName, BacktestSummary>);

  const runway = (run: typeof past) =>
    Object.fromEntries(SCENARIOS.map((s) => [s, run.forecast.scenarios![s].projectedRunway])) as Record<
      ScenarioName,
      ProjectedRunway
    >;
  return {
    pastAsOf,
    asOf,
    months,
    monthsWithinRange: months.filter((m) => m.withinRange).length,
    summary,
    projectedRunway:
      scenarios !== null && now.forecast.scenarios !== null ? { then: runway(past), now: runway(now) } : null,
  };
}
