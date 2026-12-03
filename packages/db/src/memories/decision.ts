/**
 * S12.2.4 · A saved decision becomes a memory on its own, with no question (ADR-0095: "decision" comes from
 * the decisions history). The what-if save door calls `rememberDecision` after `save_custom_change` succeeds
 * (coordinator's file call, 3 Dec 2026).
 *
 * - The memory is the system's (`author_kind` 'system', as the schema has it): it comes from something
 *   already done, not from anyone's sentence. The person is still named: the server's client carries them in
 *   `x-sq-actor`, so the audit log names them, and the decision event it points at names them as its actor.
 * - Its words are the founder's own reason, as written; its topic says what changed, by name. The reason may
 *   hold a figure ("hire 2 at $10k"): it is kept as written and `stated` stays empty, so no amount is stored as
 *   a fact. Chunk C's recall hands every memory's words to the checker as a "you told me" source (S12.3.4), so
 *   a figure from here never reaches an answer as the business's own number (rule 6).
 * - One memory per decision (the database's unique index), so a retry adds nothing.
 * - It never throws: a memory that couldn't be saved never fails the save it follows. The failure is logged
 *   by operation and code only, never the reason's words.
 *
 * TODO(S12.4.2): when "pause memory" lands (chunk D), a paused company skips this.
 */
import type { Db } from '../types';
import { memoryWrites } from './index';

/** The what-if inputs by name, in the words the decisions history uses (apps/app `changesInWords`). */
const CHANGE_WORDS: Record<string, string> = {
  revenue_growth: 'revenue growth',
  cost_growth: 'expense growth',
  cap_first_year: 'the first-year cap',
  cap_second_year: 'the second-year cap',
  hires: 'hires',
};

/** "Changed revenue growth and hires": names only, never values. Null when nothing is listed. */
export function decisionTopic(changes: readonly string[] | null): string | null {
  const words = (changes ?? []).map((c) => CHANGE_WORDS[c]).filter((w): w is string => w !== undefined);
  if (words.length === 0) return null;
  const list = words.length === 1 ? words[0]! : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
  return `Changed ${list}`;
}

export type RememberDecisionResult =
  | { status: 'remembered'; memoryId: string }
  | { status: 'skipped'; why: 'not_found' | 'not_a_what_if' | 'no_reason' }
  | { status: 'failed' };

/**
 * Remembers the saved what-if `eventId` of `companyId`. `db` is the server's client acting for the person
 * who saved it (the save door's own). Both ids come from the session and the save, never from a request body.
 */
export async function rememberDecision(
  db: Db,
  companyId: string,
  eventId: string,
  log: (message: string) => void = (m) => console.error(m),
): Promise<RememberDecisionResult> {
  try {
    const { data, error } = await db
      .from('decision_events')
      .select('id, company_id, kind, reason, changes, occurred_at')
      .eq('company_id', companyId)
      .eq('id', eventId)
      .maybeSingle();
    if (error) throw error;
    if (!data || data.company_id !== companyId) return { status: 'skipped', why: 'not_found' };
    if (data.kind !== 'assumptions_saved') return { status: 'skipped', why: 'not_a_what_if' };
    const reason = data.reason?.trim();
    if (!reason) return { status: 'skipped', why: 'no_reason' };

    const memoryId = await memoryWrites(db).fromDecision({
      companyId,
      eventId,
      body: reason,
      topic: decisionTopic(data.changes),
      validFrom: data.occurred_at.slice(0, 10),
    });
    return { status: 'remembered', memoryId };
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    log(`rememberDecision: the memory wasn't saved (${typeof code === 'string' ? code : 'unknown'})`);
    return { status: 'failed' };
  }
}
