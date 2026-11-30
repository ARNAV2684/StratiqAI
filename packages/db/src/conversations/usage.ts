/**
 * Nova usage dashboard · reads for Settings → Nova usage (parked, not in the plan yet).
 *
 * What was asked and what it cost (`nova_usage`), and a few fields of each answer (`conversation_messages`):
 * its kind, "how sure", whether the number checker passed it first time, how long it took and whether the
 * stand-in wrote it. Reads take the signed-in person's client, so the tables' policies decide what comes
 * back: a person sees their own questions, an owner or admin the whole company's (hidden chats' answers
 * drop out of their view, the questions' costs stay). Every query also names the company, and a row of
 * another company is dropped even if one came back.
 */
import { DbError } from '../queries/accounts';
import type { Db } from '../types';

/** One question to Nova, as the dashboard needs it. */
export interface NovaQuestion {
  id: string;
  userId: string;
  askedAt: string;
  costMicroUsd: number;
  model: string;
  /** The answer's message; null until the answer is done, or after its chat was deleted. */
  messageId: string | null;
}

/** The few fields of an answer the dashboard reads. */
export interface NovaAnswerQuality {
  id: string;
  kind: string | null;
  sure: 'high' | 'medium' | 'low' | null;
  passedFirstTime: boolean | null;
  durationMs: number | null;
  standIn: boolean | null;
}

/** A read returns at most 1,000 rows; questions are read a page at a time, up to this many pages. */
const PAGE = 1000;
const MAX_PAGES = 50;
/** Answers are read by id, this many at a time (keeps the request's address short). */
const ID_CHUNK = 100;

const fail = (operation: string, error: { code?: string } | null | undefined): never => {
  throw new DbError(operation, error?.code, 'the database refused it');
};

const asBool = (v: unknown): boolean | null =>
  v === 'true' || v === true ? true : v === 'false' || v === false ? false : null;
const asNumber = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const asSure = (v: unknown): NovaAnswerQuality['sure'] =>
  v === 'high' || v === 'medium' || v === 'low' ? v : null;

export function novaUsageReads(db: Db) {
  return {
    /** The questions asked in `[from, to)`, oldest first. */
    async questions(companyId: string, from: string, to: string): Promise<NovaQuestion[]> {
      const out: NovaQuestion[] = [];
      for (let page = 0; page < MAX_PAGES; page++) {
        const { data, error } = await db
          .from('nova_usage')
          .select('id, company_id, user_id, asked_at, cost_micro_usd, model, message_id')
          .eq('company_id', companyId)
          .gte('asked_at', from)
          .lt('asked_at', to)
          .order('asked_at', { ascending: true })
          .order('id', { ascending: true })
          .range(page * PAGE, page * PAGE + PAGE - 1);
        if (error) return fail('novaUsage.questions', error);
        const rows = data ?? [];
        for (const r of rows) {
          if (r.company_id !== companyId) continue;
          out.push({
            id: r.id,
            userId: r.user_id,
            askedAt: r.asked_at,
            costMicroUsd: Number(r.cost_micro_usd) || 0,
            model: r.model,
            messageId: r.message_id,
          });
        }
        if (rows.length < PAGE) break;
      }
      return out;
    },

    /** The answers with these ids that the signed-in person may read. */
    async answers(companyId: string, messageIds: readonly string[]): Promise<NovaAnswerQuality[]> {
      const ids = [...new Set(messageIds)];
      const out: NovaAnswerQuality[] = [];
      for (let i = 0; i < ids.length; i += ID_CHUNK) {
        const { data, error } = await db
          .from('conversation_messages')
          .select(
            'id, company_id, kind:answer->>kind, sure:answer->howSure->>level, ' +
              'passed:answer->meta->checker->>passedFirstTime, duration:answer->meta->>durationMs, ' +
              'standIn:answer->meta->>standIn',
          )
          .eq('company_id', companyId)
          .eq('role', 'assistant')
          .in('id', ids.slice(i, i + ID_CHUNK));
        if (error) return fail('novaUsage.answers', error);
        // JSON paths come back as text; the generated types can't describe them.
        const rows = (data ?? []) as unknown as Record<string, unknown>[];
        for (const r of rows) {
          if (r.company_id !== companyId || typeof r.id !== 'string') continue;
          out.push({
            id: r.id,
            kind: typeof r.kind === 'string' ? r.kind : null,
            sure: asSure(r.sure),
            passedFirstTime: asBool(r.passed),
            durationMs: asNumber(r.duration),
            standIn: asBool(r.standIn),
          });
        }
      }
      return out;
    },
  };
}
