/**
 * S12.8.3, S12.8.2 · Nova's track record on the Memory page (S12 chunk E): the shape the panel gets, and the
 * words for a saved what-if's call against what happened.
 *
 * Two parts, both saved numbers only (rule 6; chosen under Arnav's 4 Dec 2026 rule: "S8.8.1's cash calls from
 * the latest run, then each saved what-if's call against what happened"):
 * - the cash calls (S8.8.1): each month-end, Base's cash three months on against what the bank then held, and
 *   whether it was within 10%; the headline "5 of 7" is the run's own `track_record_hits` and
 *   `track_record_calls`, never counted here;
 * - each saved what-if (S12.8.2, `@stratiq/db/memories`' `decisionOutcomes`): its what-if line's cash at the end
 *   of the newest month closed since, against the bank's cash then; or "too early to tell".
 *
 * Nothing is worked out: rows are picked out by metric and period and passed on; numbers are only formatted.
 */
import { cents, monthLong } from '@stratiq/ui/nova';

/** How many of the newest cash calls the panel lists. */
export const CALLS_SHOWN = 12;

/** One cash call (S8.8.1). Null where the run saved no number. */
export interface TrackCallView {
  /** `YYYY-MM`: the month the call was made at the end of. */
  month: string;
  /** Base's cash three months on, as called then. */
  projectedCents: number | null;
  /** The bank's cash three months on. */
  actualCents: number | null;
  hit: boolean | null;
}

/** One closed month: what a saved what-if's line called, and what the bank held. */
export interface OutcomeCheckView {
  /** `YYYY-MM`. */
  month: string;
  predictedCents: number;
  actualCents: number;
  close: boolean;
}

/** One saved what-if on the panel. */
export interface DecisionOutcomeView {
  decisionEventId: string;
  /** yyyy-mm-dd */
  savedOn: string;
  reason: string;
  /** The newest closed month, or null while it's too early to tell. */
  check: OutcomeCheckView | null;
}

export interface TrackRecordView {
  /** The latest run's "data as of" day, or null when the company has no run yet. */
  asOf: string | null;
  /** The run's own counts (`track_record_calls`, `track_record_hits`); null when it saved none. */
  calls: number | null;
  hits: number | null;
  /** The newest `CALLS_SHOWN` calls (all of them on the practice tour), newest first. */
  items: TrackCallView[];
  /** Each saved what-if with a prediction, newest first. */
  decisions: DecisionOutcomeView[];
}

export type TrackRecordAnswer =
  ({ ok: true; practice: false } & TrackRecordView) | { ok: true; practice: true };

/** A saved row, as the engine read API gives it (only what this file reads). */
interface Row {
  metric: string;
  period: string;
  value: number | null;
}

const MONTH = /^\d{4}-\d{2}$/;

/** The cash calls from a run's saved `track_record_*` rows: picked out by metric and month, never counted. */
export function trackCallsFrom(
  rows: readonly Row[],
  shown: number = CALLS_SHOWN,
): Pick<TrackRecordView, 'calls' | 'hits' | 'items'> {
  const at = (metric: string) => rows.find((r) => r.metric === metric && r.period === 'as-of')?.value ?? null;
  const byMonth = new Map<string, TrackCallView>();
  const slot = (month: string) => {
    let c = byMonth.get(month);
    if (!c) {
      c = { month, projectedCents: null, actualCents: null, hit: null };
      byMonth.set(month, c);
    }
    return c;
  };
  for (const r of rows) {
    if (!MONTH.test(r.period)) continue;
    if (r.metric === 'track_record_projected_cash') slot(r.period).projectedCents = r.value;
    else if (r.metric === 'track_record_actual_cash') slot(r.period).actualCents = r.value;
    else if (r.metric === 'track_record_hit') slot(r.period).hit = r.value === null ? null : r.value === 1;
  }
  const items = [...byMonth.values()]
    .sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))
    .slice(0, shown);
  return { calls: at('track_record_calls'), hits: at('track_record_hits'), items };
}

/** The score as Nova says it on the tour; null when the run judged no call. */
export function trackLine({ calls, hits }: Pick<TrackRecordView, 'calls' | 'hits'>): string | null {
  if (!calls || hits === null) return null;
  return `And here's how often I was right. My cash calls, three months ahead, landed within 10% ${hits} times out of ${calls}.`;
}

/** A saved what-if's outcome as the panel and the memory card show it: the newest closed month, or none. */
export function outcomeView(o: {
  decisionEventId: string;
  occurredAt: string;
  reason: string;
  checks: readonly OutcomeCheckView[];
}): DecisionOutcomeView {
  const check = o.checks.at(-1);
  return {
    decisionEventId: o.decisionEventId,
    savedOn: o.occurredAt.slice(0, 10),
    reason: o.reason,
    check: check
      ? {
          month: check.month,
          predictedCents: check.predictedCents,
          actualCents: check.actualCents,
          close: check.close,
        }
      : null,
  };
}

/** Fixed words for the verdict: no number. Compares two saved numbers; works none out. */
export function verdictWords(check: OutcomeCheckView): string {
  if (check.close) return 'close to Nova’s call';
  return check.actualCents < check.predictedCents ? 'below Nova’s call' : 'above Nova’s call';
}

export const TOO_EARLY_WORDS = 'Too early to tell: no month has closed since this was saved.';

/** "Nova said $41,250,000 at the end of October 2026; the bank held $40,100,000, close to Nova's call." */
export function outcomeInWords(check: OutcomeCheckView | null): string {
  if (check === null) return TOO_EARLY_WORDS;
  return `Nova said ${cents(check.predictedCents)} at the end of ${monthLong(check.month)}; the bank held ${cents(check.actualCents)}, ${verdictWords(check)}.`;
}
