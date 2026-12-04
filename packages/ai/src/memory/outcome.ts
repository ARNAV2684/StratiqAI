/**
 * S12.5.1 · Answers that connect past decisions with what happened (S12 chunk E).
 *
 * The database side (`@stratiq/db/memories`' `decisionOutcomes`, S12.8.2) pairs each saved what-if's call with
 * the bank's month-end cash since. Nova's code may not import it (the import wall `ai-reads-saved-runs`), so this
 * file describes only the shape Nova uses; the chat route hands the read in with S10's reads, and
 * `outcome.contract.test.ts` holds the two shapes together.
 *
 * Every number here is a saved run's own, turned into facts so the number checker can hold the answer to them:
 * - what Nova said: the save run's what-if line, its cash at the end of the month (scenario Custom, stamped with
 *   the save run);
 * - what happened: the latest run's month-end cash for that month (stamped with the latest run).
 * Nothing is added, subtracted or worked out; the verdict is fixed words from the engine's own 10% rule, said
 * without a number. A memory never supplies a figure here.
 */
import type { FactPack, Fact } from '../facts/types';
import { formatFact } from '../facts/format';
import type { RunHeader } from '../run/types';
import { dateFact, numberFact, textFact } from '../tools/facts-from-run';

/** One month closed since the save: the what-if line's cash and the bank's (shape of the db's `CashCheck`). */
export interface SavedCashCheck {
  /** `YYYY-MM`. */
  month: string;
  predictedCents: number;
  actualCents: number;
  /** Within 10% of what happened (the engine's track-record rule). */
  close: boolean;
}

/** One saved what-if's call against what happened since (shape of the db's `DecisionOutcome`). */
export interface SavedOutcome {
  decisionEventId: string;
  occurredAt: string;
  reason: string;
  /** The run made at the save. */
  saveRunId: string;
  /** The latest run the checks come from; null when the save run is still the latest. */
  laterRun: { id: string; asOf: string | null } | null;
  /** Oldest first. Empty = too early to tell. */
  checks: SavedCashCheck[];
}

/** Fixed words, never a number: how the bank's cash sat against Nova's call. */
export const VERDICT = {
  close: "close to Nova's call",
  below: "below Nova's call",
  above: "above Nova's call",
} as const;

export const TOO_EARLY =
  "It's too early to tell how that turned out: no month has closed since it was saved.";

const MONTH = /^\d{4}-\d{2}$/;

/** The verdict for one check, in fixed words. Compares two saved numbers; works none out. */
export function verdictOf(check: SavedCashCheck): string {
  if (check.close) return VERDICT.close;
  return check.actualCents < check.predictedCents ? VERDICT.below : VERDICT.above;
}

/**
 * The facts for one saved what-if's outcome, under its decision key (`decision.<id>`): the newest closed month,
 * what Nova said, what the bank held and the verdict; or that it's too early. Empty when there's no outcome.
 */
export function decisionOutcomeFacts(run: RunHeader, key: string, outcome: SavedOutcome | undefined): Fact[] {
  if (outcome === undefined) return [];
  const check = outcome.checks.at(-1);
  if (outcome.laterRun === null || check === undefined || !MONTH.test(check.month))
    return [textFact(run, `${key}.outcome.too_early`, TOO_EARLY, { label: 'how it turned out' })];
  const period = { kind: 'month', month: check.month } as const;
  const saveRun: RunHeader = { ...run, runId: outcome.saveRunId };
  const laterRun: RunHeader = { ...run, runId: outcome.laterRun.id };
  return [
    dateFact(run, `${key}.outcome.month`, check.month, { period, label: 'the month checked' }),
    numberFact(saveRun, `${key}.outcome.predicted_cash`, 'cents', check.predictedCents, {
      period,
      scenario: 'custom',
      label: 'the cash Nova said you would have with this what-if',
    }),
    numberFact(laterRun, `${key}.outcome.actual_cash`, 'cents', check.actualCents, {
      period,
      label: 'the cash the bank held',
    }),
    textFact(run, `${key}.outcome.verdict`, verdictOf(check), { label: 'how it turned out' }),
  ];
}

/**
 * The stand-in's one sentence on how a saved what-if turned out, from the facts only (S12.5.1):
 * "Nova said that with it you'd have $X at the end of November 2026; the bank held $Y, close to Nova's call."
 * Null when the pack holds no outcome for the key.
 */
export function outcomeSentence(pack: FactPack, key: string): string | null {
  const of = (suffix: string) => pack.facts.find((f) => f.metric === `${key}.outcome.${suffix}`);
  const early = of('too_early');
  if (early && early.unit === 'text') return early.value;
  const [month, predicted, actual, verdict] = [
    of('month'),
    of('predicted_cash'),
    of('actual_cash'),
    of('verdict'),
  ];
  if (!month || !predicted || !actual || !verdict || verdict.unit !== 'text') return null;
  return `Nova said that with it you'd have ${formatFact(predicted)} at the end of ${formatFact(month)}; the bank held ${formatFact(actual)}, ${verdict.value}.`;
}
