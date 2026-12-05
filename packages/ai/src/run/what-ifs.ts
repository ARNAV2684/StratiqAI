/**
 * S11.1.1 · What Nova reads about a company's what-ifs and decisions: S10's read API (S10.4.2,
 * `decisionReads` in `@stratiq/db/decisions`), as Nova needs it.
 *
 * Nova's library imports only the engine's read API (the import wall `ai-reads-saved-runs`), so these
 * reads are handed in by the server, the way the connections' sync time is: the chat route passes
 * `decisionReads(<the signed-in person's client>)`, whose shape matches this one (a test holds the two
 * together). The database's policies keep every read inside that person's company; S10's reads also
 * drop any row of another company; the reader asks only about the signed-in one.
 *
 * Read only. Nothing here works a number out: the saved what-if line is the engine's, saved with the run.
 */

import type { SavedOutcome } from '../memory/outcome';

/** The kinds of entry in the decisions history (`decision_events.kind`). */
export type SavedDecisionKind = 'assumptions_saved' | 'item_dismissed' | 'bank_account_confirmed';

/** One hire line of a saved what-if. */
export interface SavedHire {
  people: number;
  monthlyCostCents: number;
  /** `YYYY-MM`. */
  startMonth: string;
}

/** A saved what-if's choices; null means "the same as Base" (rates) or "the standard cap" (caps). */
export interface SavedChoices {
  revenueGrowthPpm: number | null;
  costGrowthPpm: number | null;
  capFirstYearPpm: number | null;
  capSecondYearPpm: number | null;
  hires: SavedHire[];
}

/** One saved version of the company's what-if. */
export interface SavedWhatIf {
  id: string;
  version: number;
  effectiveAt: string;
  /** The founder's reason: quoted data. */
  reason: string;
  choices: SavedChoices;
}

/** One entry in the decisions history. */
export interface SavedDecision {
  id: string;
  occurredAt: string;
  kind: SavedDecisionKind;
  /** The founder's reason: quoted data. */
  reason: string | null;
  /** For a saved what-if: the names of the inputs it changed (never values). */
  changes: string[] | null;
  /** For a bank account: the founder's yes or no. */
  answer: boolean | null;
  /** For a saved what-if: the version it made. */
  assumptionSetId: string | null;
}

/** The saved what-if line's as-of numbers in a run (the forecast's own, as Base has). */
export interface SavedCustomLine {
  asOf: { metric: string; value: number | null; unit: string }[];
}

export interface WhatIfReads {
  /** Every version, newest first. */
  assumptionVersions(companyId: string, page?: { limit?: number }): Promise<SavedWhatIf[]>;
  /** The history, newest first. */
  decisionEvents(
    companyId: string,
    options?: { kinds?: readonly SavedDecisionKind[]; limit?: number },
  ): Promise<{ events: SavedDecision[] }>;
  /** The saved what-if line of one run; empty when the run has none. */
  customSeries(companyId: string, runId: string): Promise<SavedCustomLine>;
  /** S12.8.2 · Each saved what-if's call against what happened since; absent = not passed in. */
  decisionOutcomes?(companyId: string, page?: { limit?: number }): Promise<{ outcomes: SavedOutcome[] }>;
}

/**
 * S10's reads for a company that can save nothing: the practice tour and the practice company. Nova says
 * "You haven't saved a what-if yet." and "No decisions are recorded yet.", the same words a new company
 * sees, instead of "not available yet" (Arnav, 2 Dec 2026: "Nothing saved yet (Recommended)").
 */
export const NO_SAVED_WHAT_IFS: WhatIfReads = {
  assumptionVersions: async () => [],
  decisionEvents: async () => ({ events: [] }),
  customSeries: async () => ({ asOf: [] }),
};

/** One hire line for a trial: whole people, each person's monthly cost in cents, the first month (`YYYY-MM`). */
export interface TrialHire {
  people: number;
  monthlyCostCents: number;
  startMonth: string;
}

/**
 * What the engine's trial gives back (S10's `trialRun`, S11.8.7): the what-if line worked out on the latest
 * saved run, in memory, nothing saved. Only the parts Nova says are named here.
 */
export type TrialOutcome =
  | {
      ok: true;
      runId: string;
      asOf: string;
      line: {
        projectedRunway: {
          status: 'runs_out' | 'cash_flow_positive' | 'more_than_24_months' | 'out_of_cash_now';
          month: string | null;
          monthsFromNow: number | null;
        };
        /** ADR-0101: the first forecast month where more comes in than goes out; null if none. */
        cashFlowPositiveMonth: string | null;
        lowestBalance: { cents: number; month: string };
        hires: (TrialHire & { startsBeforeForecast: boolean; startsAfterForecast: boolean })[];
      } | null;
    }
  | { ok: false; problems: string[] };

/**
 * Try a what-if on the company's latest saved run (S11.8.7). The chat route passes S10's `trialRun` in,
 * bound to the signed-in person's read source; Nova never runs the engine itself (import wall, rule 6).
 */
export type WhatIfTrial = (companyId: string, whatIf: { hires: TrialHire[] }) => Promise<TrialOutcome>;
