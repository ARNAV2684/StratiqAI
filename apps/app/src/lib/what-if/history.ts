/**
 * S10 chunk F (S10.3.3, S10.4.1) · What the saved versions and the decisions history show, from the
 * decisions read API (`decisionReads`, `@stratiq/db/decisions`). Only look-ups: who did it (a teammate's name,
 * or "A former teammate" when they've left; assumptions.md, "The timeline"), which version an entry made,
 * and Nova's prediction from the save day. Nothing is worked out (rule 6).
 */
import type {
  AssumptionVersion,
  DecisionEvent,
  DecisionKind,
  HistoryCursor,
  Prediction,
  SavedPrediction,
  WhatIfChange,
} from '@stratiq/db/decisions';

export const FORMER_TEAMMATE = 'A former teammate';
/** A member who hasn't given a name: never their email (review fix 15, 6 Dec 2026). */
export const UNNAMED_TEAMMATE = 'A teammate';

/** A company member as the team list returns them. */
export interface MemberName {
  user_id: string;
  email: string;
  full_name: string | null;
}

/**
 * Each member's name, by login. One who hasn't given a name is "A teammate": an email address is never shown
 * (Arnav, 6 Dec 2026: "Hide the email address in 'Turned back on by …'").
 */
export function namesOf(members: readonly MemberName[]): Map<string, string> {
  return new Map(members.map((m) => [m.user_id, m.full_name?.trim() || UNNAMED_TEAMMATE]));
}

const who = (names: Map<string, string>, id: string | null) =>
  id === null ? 'StratiqAI' : (names.get(id) ?? FORMER_TEAMMATE);

/** One saved version, as the scenarios page lists and compares it. */
export interface VersionView {
  version: number;
  savedAt: string;
  reason: string;
  by: string;
  choices: WhatIfChange;
  /** Nova's prediction on the save day, or null when none was kept. */
  prediction: Prediction | null;
}

export function versionsView(
  versions: readonly AssumptionVersion[],
  predictions: readonly SavedPrediction[],
  names: Map<string, string>,
): VersionView[] {
  const bySet = new Map(predictions.map((p) => [p.assumptionSetId, p.prediction]));
  return versions.map((v) => ({
    version: v.version,
    savedAt: v.effectiveAt,
    reason: v.reason,
    by: who(names, v.createdBy),
    choices: v.choices,
    prediction: bySet.get(v.id) ?? null,
  }));
}

/** The changed inputs' names, as the database records them, in the founder's words. */
const CHANGE_WORDS: Record<string, string> = {
  revenue_growth: 'revenue growth',
  cost_growth: 'expense growth',
  cap_first_year: 'the first-year cap',
  cap_second_year: 'the second-year cap',
  hires: 'hires',
};

/** "revenue growth and hires", "revenue growth, the first-year cap and hires". */
export function changesInWords(changes: readonly string[] | null): string | null {
  const words = (changes ?? []).map((c) => CHANGE_WORDS[c] ?? c);
  if (words.length === 0) return null;
  if (words.length === 1) return words[0]!;
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** One entry in the decisions history. */
export interface HistoryEntry {
  id: string;
  at: string;
  kind: DecisionKind;
  by: string;
  reason: string | null;
  /** assumptions_saved: the version it made, when it's one of those read. */
  version: number | null;
  /** assumptions_saved: what changed, in words ("revenue growth and hires"). */
  changed: string | null;
  prediction: Prediction | null;
  /** bank_account_confirmed: the founder's answer. */
  answer: boolean | null;
}

export interface HistoryPage {
  entries: HistoryEntry[];
  /** Where "Show more" starts, or null when there's no more. */
  next: HistoryCursor | null;
}

export function historyView(
  page: { events: readonly DecisionEvent[]; next: HistoryCursor | null },
  names: Map<string, string>,
  versionOfSet: Map<string, number>,
): HistoryPage {
  return {
    entries: page.events.map((e) => ({
      id: e.id,
      at: e.occurredAt,
      kind: e.kind,
      by: who(names, e.actorId),
      reason: e.reason,
      version: e.assumptionSetId === null ? null : (versionOfSet.get(e.assumptionSetId) ?? null),
      changed: changesInWords(e.changes),
      prediction: e.prediction,
      answer: e.answer,
    })),
    next: page.next,
  };
}

/** The history's filters (S10.4.1): all, or one kind. */
export const HISTORY_FILTERS: Record<string, readonly DecisionKind[] | undefined> = {
  all: undefined,
  saved: ['assumptions_saved'],
  dismissed: ['item_dismissed'],
  confirmed: ['bank_account_confirmed'],
};
