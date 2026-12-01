/**
 * S10 chunk E0 (2 Dec 2026) · Three figures the engine works out and saves so screens never do (rule 6):
 *   - `runway_danger_cash`: the runway chart's danger line (S9.6.6), 3 months of the 6-month average Net
 *     Cash Burn; none when the company isn't burning cash (rules.md section 10);
 *   - `mrr_growth`: each complete month's MRR against the month before, in bp (Arnav, 2 Dec: "Complete
 *     months only"); none after a month of zero MRR (rules.md section 5);
 *   - `forecast_lower_confidence`: for each forecast month, whether it is lower confidence (month 13 on,
 *     or every month under 6 months of history; rules.md section 11). One rule for every case.
 * The answer key works all three out on its own (Arnav, 2 Dec: "Add to the answer key").
 */
import { shareBp } from './facts';
import type { CurrentRunway, ForecastRun } from './forecast';
import type { IsoMonth } from './types';

/** The danger line is this many months of the average Net Cash Burn. */
export const DANGER_MONTHS = 3;

/** 3 × the average Net Cash Burn of current runway, in cents; null when there is no burn to measure. */
export function runwayDangerCash(runway: Pick<CurrentRunway, 'averageNetCashBurn'>): number | null {
  const average = runway.averageNetCashBurn;
  return average === null || average <= 0 ? null : DANGER_MONTHS * average;
}

/**
 * MRR growth of each complete month after the first, in bp of the month before (half away from zero);
 * null when the month before had no MRR. The month under way is never read.
 */
export function mrrGrowth(
  complete: readonly IsoMonth[],
  mrr: Readonly<Record<IsoMonth, { total: number }>>,
): { month: IsoMonth; bp: number | null }[] {
  return complete.slice(1).map((month, i) => {
    const before = mrr[complete[i]!]!.total;
    return { month, bp: shareBp(mrr[month]!.total - before, before) };
  });
}

/** Each forecast month and whether it is lower confidence. Every case shares the rule, so Base's is read. */
export function forecastLowerConfidence(forecast: ForecastRun): { month: IsoMonth; lower: boolean }[] {
  return forecast.scenarios === null
    ? []
    : forecast.scenarios.base.months.map((m) => ({ month: m.month, lower: m.confidence === 'lower' }));
}
