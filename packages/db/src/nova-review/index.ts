/**
 * S11.4.5, S11.3.4 · What gets saved for review (migration `nova_review`, pgTAP 0021): a founder's thumb on
 * one of Nova's answers, and every draft the number checker blocked.
 *
 * Arnav, 2 Dec 2026: "You go with all recommended options and build"; staff see a client's words "Only with
 * break-glass" (30 Nov). Writes take the server's own client with the person named in its `x-sq-actor`
 * header (the database checks the answer or chat is theirs). Reads take the signed-in person's client: the
 * asker reads their own thumbs back; staff read the words only under an open break-glass (the tables' own
 * policies). The staff summary (no words) is the server's key only (`nova_review_server_only`, the 20 Nov
 * advisor rule): `reviewSummary(serverDb)` names the staff member, taken from their checked session.
 * Failures name the operation and the database's code, never a value.
 */
import type { Database, Json } from '../database.types';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';

type Tables = Database['public']['Tables'];
type Functions = Database['public']['Functions'];
export type FeedbackRow = Tables['nova_answer_feedback']['Row'];
export type CheckerFailureRow = Tables['nova_checker_failures']['Row'];

export type Rating = 'up' | 'down';

/** A blocked draft as the pipeline records it (`@stratiq/ai` `CheckerFailureRecord`, less its time). */
export interface BlockedDraft {
  companyId: string;
  conversationId: string;
  question: string;
  draft: string;
  failures: Json[];
  attempt: 1 | 2;
  model: string;
  promptVersion: string;
}

/** One row of the staff list of blocked drafts: no words. */
export interface BlockedSummary {
  id: string;
  companyId: string;
  companyName: string;
  at: string;
  attempt: number;
  failedCount: number;
  model: string;
  promptVersion: string;
  /** The caller holds an open break-glass for the company, so its words can be read. */
  wordsOpen: boolean;
}

/** One row of the staff list of feedback: no note. */
export interface FeedbackSummary {
  id: string;
  companyId: string;
  companyName: string;
  at: string;
  rating: Rating;
  hasNote: boolean;
  wordsOpen: boolean;
}

/** The longest question and draft the table keeps; longer ones are cut, so a blocked draft is never lost. */
export const QUESTION_MAX = 4000;
export const DRAFT_MAX = 20000;
/** The most rows a staff list shows. */
export const REVIEW_LIST_MAX = 200;

const fail = (operation: string, error: { code?: string } | null | undefined): never => {
  throw new DbError(operation, error?.code, 'the database refused it');
};

const cut = (s: string, max: number) => (s.length > max ? s.slice(0, max) : s) || '(empty)';

/** Writes, by the server's own client acting for the person (`x-sq-actor`). */
export function reviewWrites(db: Db) {
  return {
    /**
     * Keep the person's latest thumb (and note) on an answer: change the one there, or add it. Two presses
     * at once: the second insert meets the first's row and changes it instead.
     */
    async saveFeedback(input: {
      companyId: string;
      userId: string;
      messageId: string;
      rating: Rating;
      note: string | null;
    }): Promise<void> {
      const change = async () => {
        const { data, error } = await db
          .from('nova_answer_feedback')
          .update({ rating: input.rating, note: input.note })
          .eq('company_id', input.companyId)
          .eq('message_id', input.messageId)
          .eq('user_id', input.userId)
          .select('id');
        if (error) return fail('saveFeedback', error);
        return (data ?? []).length > 0;
      };
      if (await change()) return;
      const { error } = await db.from('nova_answer_feedback').insert({
        company_id: input.companyId,
        message_id: input.messageId,
        user_id: input.userId,
        rating: input.rating,
        note: input.note,
      });
      if (!error) return;
      if (error.code === '23505' && (await change())) return;
      fail('saveFeedback', error);
    },

    /** Log a draft the number checker blocked. */
    async logBlockedDraft(input: BlockedDraft): Promise<void> {
      const { error } = await db.from('nova_checker_failures').insert({
        company_id: input.companyId,
        conversation_id: input.conversationId,
        question: cut(input.question, QUESTION_MAX),
        draft: cut(input.draft, DRAFT_MAX),
        failures: input.failures,
        attempt: input.attempt,
        model: input.model,
        prompt_version: input.promptVersion,
      });
      if (error) fail('logBlockedDraft', error);
    },
  };
}

/** Reads, by the signed-in person's own client; the tables' policies decide what comes back. */
export function reviewReads(db: Db) {
  return {
    /** The signed-in person's own thumbs on these answers (to show them on a reopened chat). */
    async ratings(companyId: string, userId: string, messageIds: string[]): Promise<Map<string, Rating>> {
      if (messageIds.length === 0) return new Map();
      const { data, error } = await db
        .from('nova_answer_feedback')
        .select('message_id, company_id, user_id, rating')
        .eq('company_id', companyId)
        .eq('user_id', userId)
        .in('message_id', messageIds.slice(0, 500));
      if (error) return fail('ratings', error);
      const out = new Map<string, Rating>();
      for (const r of (data ?? []) as Pick<FeedbackRow, 'message_id' | 'company_id' | 'user_id' | 'rating'>[])
        if (r.company_id === companyId && r.user_id === userId && (r.rating === 'up' || r.rating === 'down'))
          out.set(r.message_id, r.rating);
      return out;
    },

    /** Staff under an open break-glass: one company's blocked drafts with their words (none otherwise). */
    async blockedWords(companyId: string, limit = 50): Promise<CheckerFailureRow[]> {
      const { data, error } = await db
        .from('nova_checker_failures')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false })
        .limit(Math.min(Math.max(1, limit), REVIEW_LIST_MAX));
      if (error) return fail('blockedWords', error);
      return ((data ?? []) as CheckerFailureRow[]).filter((r) => r.company_id === companyId);
    },

    /** Staff under an open break-glass: one company's notes (none otherwise). */
    async feedbackNotes(companyId: string, limit = 50): Promise<FeedbackRow[]> {
      const { data, error } = await db
        .from('nova_answer_feedback')
        .select('*')
        .eq('company_id', companyId)
        .not('note', 'is', null)
        .order('created_at', { ascending: false })
        .limit(Math.min(Math.max(1, limit), REVIEW_LIST_MAX));
      if (error) return fail('feedbackNotes', error);
      return ((data ?? []) as FeedbackRow[]).filter((r) => r.company_id === companyId);
    },
  };
}

/**
 * The admin console's "Nova review" summary, by the server's own client only: call it after `requireStaff`,
 * with the staff member's id from that session, never one from the request. The database gives rows to admin
 * and support staff only, and says per company whether that person holds an open break-glass (`wordsOpen`).
 */
export function reviewSummary(db: Db) {
  return {
    /** Every blocked draft, newest first, without its words. Founders and sales staff get none. */
    async blocked(staffUserId: string, limit = 100): Promise<BlockedSummary[]> {
      const { data, error } = await db.rpc('nova_review_blocked', {
        p_staff_user_id: staffUserId,
        p_limit: Math.min(Math.max(1, limit), REVIEW_LIST_MAX),
      });
      if (error) return fail('blockedSummary', error);
      return ((data ?? []) as Functions['nova_review_blocked']['Returns']).map((r) => ({
        id: r.id,
        companyId: r.company_id,
        companyName: r.company_name,
        at: r.created_at,
        attempt: r.attempt,
        failedCount: r.failed_count,
        model: r.model,
        promptVersion: r.prompt_version,
        wordsOpen: r.words_open,
      }));
    },

    /** Every thumb, newest first, without its note. */
    async feedback(staffUserId: string, limit = 100): Promise<FeedbackSummary[]> {
      const { data, error } = await db.rpc('nova_review_feedback', {
        p_staff_user_id: staffUserId,
        p_limit: Math.min(Math.max(1, limit), REVIEW_LIST_MAX),
      });
      if (error) return fail('feedbackSummary', error);
      return ((data ?? []) as Functions['nova_review_feedback']['Returns'])
        .filter((r) => r.rating === 'up' || r.rating === 'down')
        .map((r) => ({
          id: r.id,
          companyId: r.company_id,
          companyName: r.company_name,
          at: r.created_at,
          rating: r.rating as Rating,
          hasNote: r.has_note,
          wordsOpen: r.words_open,
        }));
    },
  };
}
