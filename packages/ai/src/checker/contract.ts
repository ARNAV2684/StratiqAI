import type { FactPack } from '../facts/types';

/**
 * The contract between the pipeline and the number checker (S11.3).
 *
 * `CheckedText` is text that has passed the checker. The pipeline can only show `CheckedText`: an
 * `Answer` holds one, and the only way to get one is from a checker's passing result. That is how
 * "100% of shown answers have passed the checker" is enforced by the types, not by convention.
 */

/** The pipeline's rewrite request starts with this, so it is never mistaken for a founder's question. */
export const REWRITE_MARKER = '[number check]';

declare const checked: unique symbol;
export type CheckedText = string & { readonly [checked]: true };

/** For checker implementations only. Not exported from the package index. */
export function brandChecked(text: string): CheckedText {
  return text as CheckedText;
}

export type NumberKind = 'money' | 'percent' | 'duration' | 'date' | 'count' | 'time';

/** Where an accepted number came from. */
export type NumberProvenance =
  | { from: 'fact'; factId: string }
  | { from: 'founder' }
  | { from: 'memory'; memoryId: string }
  | { from: 'allowed'; rule: string };

export interface AcceptedNumber {
  text: string;
  kind: NumberKind;
  index: number;
  provenance: NumberProvenance;
}

export interface FailedNumber {
  text: string;
  kind: NumberKind;
  index: number;
  /** Why it failed, in plain words, for the rewrite request and the admin log. */
  reason: string;
}

/** A number the founder stated in a memory; allowed in answers when attributed ("you told me"). */
export interface MemoryNumberSource {
  memoryId: string;
  /** The founder's own sentence, which the numbers are read from. */
  text: string;
}

export interface CheckInput {
  /** The drafted answer. */
  text: string;
  /** Every fact pack returned by a tool in THIS conversation. */
  packs: FactPack[];
  /** Everything the founder typed in this conversation, including the current question. */
  founderMessages: string[];
  memories?: MemoryNumberSource[];
}

export type CheckResult =
  | { ok: true; text: CheckedText; accepted: AcceptedNumber[]; citedFactIds: string[]; memoryIds: string[] }
  | { ok: false; failures: FailedNumber[]; accepted: AcceptedNumber[] };

export interface AnswerChecker {
  check(input: CheckInput): CheckResult;
}

/** One logged checker failure, for the admin console (S11.3.4). */
export interface CheckerFailureRecord {
  at: string;
  companyId: string;
  conversationId?: string;
  question: string;
  draft: string;
  failures: FailedNumber[];
  /** 1 = the first draft failed; 2 = the rewrite failed too. */
  attempt: 1 | 2;
  model: string;
  promptVersion: string;
}

export interface CheckerLog {
  record(entry: CheckerFailureRecord): void | Promise<void>;
}

export class InMemoryCheckerLog implements CheckerLog {
  readonly entries: CheckerFailureRecord[] = [];
  record(entry: CheckerFailureRecord): void {
    this.entries.push(entry);
  }
}
