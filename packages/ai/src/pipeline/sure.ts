import type { Fact, MissingItem } from '../facts/types';
import { STALE_AFTER_HOURS } from '../tools/missing';

/**
 * S11.8.2 · "How sure": High, Medium or Low with the reason, taken from the facts an answer says.
 * Never a percentage. Arnav's rule (30 Nov 2026, "Use this rule (Recommended)"):
 *   High   past numbers, 6+ months of history, data under 2 days old;
 *   Medium a forecast's first year, the month still under way, or growth capped;
 *   Low    under 6 months of history, data over 2 days old, or a forecast's second year.
 * An answer takes the least sure of its numbers. Reasons are fixed sentences with no numbers in them,
 * so the number checker always lets them through.
 */

export type SureLevel = 'high' | 'medium' | 'low';

export interface HowSure {
  level: SureLevel;
  /** Why, in plain English: the reasons for this level only. */
  reasons: string[];
}

export interface SureInput {
  /** The facts whose numbers the answer says. */
  cited: Fact[];
  /** What's missing, from the conversation's fact packs. */
  missing: MissingItem[];
  /** The run's "data as of" date (`YYYY-MM-DD`). */
  dataAsOf: string | null;
  /** The connections' newest successful sync, when known (never guessed). */
  lastSyncedAt: string | null;
  now: Date;
}

export const SURE_REASON = {
  shortHistory: "There isn't much history yet, so the averages have little to go on.",
  oldData: "The data hasn't been refreshed recently, so it may be out of date.",
  secondYear: 'It depends on the second year of the forecast, which is less certain than the first.',
  forecast: 'It is a forecast, not a figure from your books.',
  toDate: "This month isn't over yet, so the figure can still change.",
  capped: 'Growth was faster than the forecast allows, so it uses the capped rate.',
  high: 'These are figures from your books, with enough history and up-to-date data.',
} as const;

const HOUR_MS = 3_600_000;

/** How old the data is: from the last sync when known, else from the end of the "data as of" day. */
function dataIsOld(input: SureInput): boolean {
  const from = input.lastSyncedAt
    ? Date.parse(input.lastSyncedAt)
    : input.dataAsOf
      ? Date.parse(`${input.dataAsOf}T00:00:00Z`) + 24 * HOUR_MS
      : null;
  return from !== null && (input.now.getTime() - from) / HOUR_MS > STALE_AFTER_HOURS;
}

/**
 * A number the answer says about the company: not a rule of the engine, a name or a date, and not a
 * line of the decisions history (a what-if's version number is a label, not a figure from the books).
 */
const isFigure = (f: Fact): boolean =>
  !f.metric.startsWith('rules.') &&
  !f.metric.startsWith('decision.') &&
  f.unit !== 'text' &&
  f.unit !== 'date' &&
  f.unit !== 'flag';

export function howSure(input: SureInput): HowSure | null {
  const facts = input.cited.filter(isFigure);
  if (facts.length === 0) return null;
  const has = (kind: MissingItem['kind']) => input.missing.some((m) => m.kind === kind);
  const forecast = facts.filter((f) => f.scenario !== 'actual');

  const low: string[] = [];
  if (has('short_history')) low.push(SURE_REASON.shortHistory);
  if (has('stale_sync') || dataIsOld(input)) low.push(SURE_REASON.oldData);
  if (forecast.some((f) => f.confidence === 'lower')) low.push(SURE_REASON.secondYear);
  if (low.length > 0) return { level: 'low', reasons: low };

  const medium: string[] = [];
  if (forecast.length > 0) medium.push(SURE_REASON.forecast);
  if (facts.some((f) => f.toDate)) medium.push(SURE_REASON.toDate);
  if (forecast.length > 0 && has('capped_growth')) medium.push(SURE_REASON.capped);
  if (medium.length > 0) return { level: 'medium', reasons: medium };

  return { level: 'high', reasons: [SURE_REASON.high] };
}
