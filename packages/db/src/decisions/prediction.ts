/**
 * S10.6.3 · Nova's prediction, kept with each saved what-if: what the run made at the save said about the
 * what-if line and about Base, on that day. The database reads it from the run (`save_custom_change`), so
 * it is always the run's own answer; it is never changed afterwards. S12.8.2 compares it with what
 * really happened.
 */

/** One forecast line on the save day. Months are `yyyymm` numbers (202709 = September 2027). */
export interface LinePrediction {
  /** `runs_out`, `cash_flow_positive` (ADR-0101), `more_than_24_months` or `out_of_cash_now`. */
  runwayStatus: string;
  /** The month the money runs out; null when it lasts beyond the 24 forecast months. */
  runwayMonth: number | null;
  runwayMonthsFromNow: number | null;
  lowestBalanceCents: number | null;
  lowestBalanceMonth: number | null;
}

export interface Prediction {
  /** The as-of date of the run the save made. */
  asOf: string;
  /** The what-if line. */
  custom: LinePrediction;
  /** Base, or null when the books were too short for Base, Best and Worst. */
  base: LinePrediction | null;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const numberOrNull = (v: unknown): number | null => (typeof v === 'number' ? v : null);

function linePrediction(raw: unknown): LinePrediction | null {
  if (!isObject(raw) || typeof raw.runway_status !== 'string') return null;
  return {
    runwayStatus: raw.runway_status,
    runwayMonth: numberOrNull(raw.runway_month),
    runwayMonthsFromNow: numberOrNull(raw.runway_months_from_now),
    lowestBalanceCents: numberOrNull(raw.lowest_balance_cents),
    lowestBalanceMonth: numberOrNull(raw.lowest_balance_month),
  };
}

/** The stored prediction (`decision_events.prediction`), or null when it isn't one. */
export function parsePrediction(raw: unknown): Prediction | null {
  if (!isObject(raw) || typeof raw.as_of !== 'string') return null;
  const custom = linePrediction(raw.custom);
  if (custom === null) return null;
  return { asOf: raw.as_of, custom, base: linePrediction(raw.base) };
}
