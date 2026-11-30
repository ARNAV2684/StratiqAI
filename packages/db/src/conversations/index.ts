/**
 * S11.5.1–S11.5.3 · Nova's chats, what each question cost, and the clean-up (migration
 * `nova_conversations`, docs/ai/wiring.md sections 4 and 5).
 *
 * Arnav's choices (30 Nov 2026): a chat is read by "The person + owner/admins", StratiqAI staff "Only with
 * break-glass"; deleting a chat is "Hidden, kept 30 days"; chats are kept "12 months" after the last message.
 *
 * Writes take the server's own client with the person named in its `x-sq-actor` header (the database
 * checks the person is the chat's and is in the company). Reads take the signed-in person's client, so the
 * tables' policies decide what comes back (pgTAP 0020); every query also names the company, and a row of
 * another company is dropped even if one came back. Failures name the operation and the database's code,
 * never a value.
 *
 * The limits themselves are `@stratiq/ai`'s pure rules (`decideAsk`); `limitInputs` reads what they need.
 */
import type { Database, Json } from '../database.types';
import { DbError } from '../queries/accounts';
import type { Db } from '../types';

type Tables = Database['public']['Tables'];
export type ConversationRow = Tables['conversations']['Row'];
export type ConversationMessageRow = Tables['conversation_messages']['Row'];
export type NovaUsageRow = Tables['nova_usage']['Row'];

/** A deleted chat is hidden this long, then removed (Arnav, 30 Nov 2026: "Hidden, kept 30 days"). */
export const HIDDEN_KEEP_DAYS = 30;
/** The longest title kept: the first question, shortened. The database allows 200. */
export const TITLE_MAX = 80;
/** Chats listed at a time. */
export const CONVERSATIONS_PAGE = 20;

/** A chat as the list shows it. */
export interface Conversation {
  id: string;
  title: string;
  userId: string;
  createdAt: string;
  lastMessageAt: string;
  /** When it was deleted, while it can still be brought back. Null = shown. */
  hiddenAt: string | null;
}

/** One message of a chat, oldest first. */
export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** An answer's whole shape (`@stratiq/ai` `Answer`); null for a question. */
  answer: Json | null;
  /** The fact packs an answer's tools returned; null for a question. */
  factPacks: Json[] | null;
  runIds: string[] | null;
  createdAt: string;
}

/** What the limits need (`@stratiq/ai` `decideAsk`). */
export interface LimitInputs {
  /** When this person's questions were accepted in the last 24 hours (milliseconds). */
  previousAsksMs: number[];
  /** The company's AI spend from `monthFrom`, in micro-dollars. */
  spentThisMonthMicroUsd: number;
}

const DAY_MS = 24 * 3600_000;

/** A chat's title from its first question: one line, at most 80 characters, cut at a word. */
export function titleFrom(question: string): string {
  const line = question.replace(/\s+/g, ' ').trim();
  if (line.length <= TITLE_MAX) return line || 'New chat';
  const cut = line.slice(0, TITLE_MAX - 1);
  const atWord = cut.lastIndexOf(' ');
  return `${(atWord > TITLE_MAX / 2 ? cut.slice(0, atWord) : cut).trimEnd()}…`;
}

const fail = (operation: string, error: { code?: string } | null | undefined): never => {
  throw new DbError(operation, error?.code, 'the database refused it');
};

const toConversation = (r: ConversationRow): Conversation => ({
  id: r.id,
  title: r.title,
  userId: r.user_id,
  createdAt: r.created_at,
  lastMessageAt: r.last_message_at,
  hiddenAt: r.hidden_at,
});

const toMessage = (r: ConversationMessageRow): ConversationMessage => ({
  id: r.id,
  role: r.role === 'assistant' ? 'assistant' : 'user',
  content: r.content,
  answer: r.answer,
  factPacks: Array.isArray(r.fact_packs) ? r.fact_packs : null,
  runIds: r.run_ids,
  createdAt: r.created_at,
});

const CONVERSATION_COLUMNS = 'id, company_id, user_id, title, created_at, last_message_at, hidden_at';
const MESSAGE_COLUMNS =
  'id, conversation_id, company_id, role, content, answer, fact_packs, run_ids, created_at';

/** Writes, by the server's own client acting for the person (`x-sq-actor`). */
export function conversationWrites(db: Db) {
  const insertOne = async <T extends 'conversations' | 'conversation_messages' | 'nova_usage'>(
    operation: string,
    table: T,
    row: Tables[T]['Insert'],
  ): Promise<string> => {
    // The builder's generic over a union of tables is too wide for the type checker; each caller passes its
    // own table's Insert shape.
    const result = await (db.from(table) as unknown as ReturnType<Db['from']>)
      .insert(row as never)
      .select('id')
      .single();
    if (result.error || !result.data) return fail(operation, result.error);
    return (result.data as { id: string }).id;
  };

  return {
    /** Start a chat for the person; its title is the first question, shortened. */
    startConversation(input: { companyId: string; userId: string; firstQuestion: string }) {
      return insertOne('startConversation', 'conversations', {
        company_id: input.companyId,
        user_id: input.userId,
        title: titleFrom(input.firstQuestion),
      });
    },

    /** Add the person's question to their chat. */
    addQuestion(input: { companyId: string; conversationId: string; question: string }) {
      return insertOne('addQuestion', 'conversation_messages', {
        company_id: input.companyId,
        conversation_id: input.conversationId,
        role: 'user',
        content: input.question,
      });
    },

    /** Add Nova's answer, with its whole shape, the fact packs its tools returned and its runs. */
    addAnswer(input: {
      companyId: string;
      conversationId: string;
      text: string;
      answer: Json;
      factPacks: Json[];
      runIds: string[];
    }) {
      return insertOne('addAnswer', 'conversation_messages', {
        company_id: input.companyId,
        conversation_id: input.conversationId,
        role: 'assistant',
        content: input.text,
        answer: input.answer,
        fact_packs: input.factPacks,
        run_ids: input.runIds,
      });
    },

    /** Record a question as accepted, before Nova answers (the rate limit counts it from here). */
    recordAsk(input: { companyId: string; userId: string; model: string }) {
      return insertOne('recordAsk', 'nova_usage', {
        company_id: input.companyId,
        user_id: input.userId,
        model: input.model,
      });
    },

    /** Fill in what the answer cost and which message it was. Fails when no such question is found. */
    async finishAsk(input: {
      companyId: string;
      usageId: string;
      costMicroUsd: number;
      messageId: string | null;
    }) {
      // A cost that isn't a number is a bug upstream: refuse it rather than record the answer as free.
      if (!Number.isFinite(input.costMicroUsd))
        throw new DbError('finishAsk', 'invalid_cost', 'the cost is not a number');
      const { data, error } = await db
        .from('nova_usage')
        .update({ cost_micro_usd: Math.max(0, Math.ceil(input.costMicroUsd)), message_id: input.messageId })
        .eq('company_id', input.companyId)
        .eq('id', input.usageId)
        .select('id');
      if (error) return fail('finishAsk', error);
      if (!data || data.length === 0) throw new DbError('finishAsk', 'not_found', 'no such question');
    },

    /**
     * "Delete this conversation": hidden for 30 days (the database stamps the time), then removed. True when
     * this call hid it; false when it was already hidden or isn't there (a second click does nothing).
     */
    async hideConversation(input: { companyId: string; conversationId: string }): Promise<boolean> {
      const { data, error } = await db
        .from('conversations')
        .update({ hidden_at: new Date().toISOString() })
        .eq('company_id', input.companyId)
        .eq('id', input.conversationId)
        .is('hidden_at', null)
        .select('id');
      if (error) return fail('hideConversation', error);
      return (data ?? []).length > 0;
    },

    /** Bring a deleted chat back, within its 30 days. True when this call brought it back. */
    async restoreConversation(input: { companyId: string; conversationId: string }): Promise<boolean> {
      const { data, error } = await db
        .from('conversations')
        .update({ hidden_at: null })
        .eq('company_id', input.companyId)
        .eq('id', input.conversationId)
        .not('hidden_at', 'is', null)
        .select('id');
      if (error) return fail('restoreConversation', error);
      return (data ?? []).length > 0;
    },

    /** The clean-up: chats hidden 30 days ago, chats and question records over 12 months old. On demand. */
    async purge(): Promise<{ hiddenRemoved: number; expiredRemoved: number; usageRemoved: number }> {
      const { data, error } = await db.rpc('purge_nova_data');
      if (error) return fail('purgeNovaData', error);
      const row = (data ?? [])[0];
      return {
        hiddenRemoved: row?.hidden_removed ?? 0,
        expiredRemoved: row?.expired_removed ?? 0,
        usageRemoved: row?.usage_removed ?? 0,
      };
    },

    /**
     * What the limits need: this person's questions in the 24 hours before `now`, and the company's spend
     * from `monthFrom` (`@stratiq/ai` `budgetMonth(now).from`).
     */
    async limitInputs(input: {
      companyId: string;
      userId: string;
      now: Date;
      monthFrom: string;
    }): Promise<LimitInputs> {
      const dayFrom = new Date(input.now.getTime() - DAY_MS).toISOString();
      const [asks, spend] = await Promise.all([
        db
          .from('nova_usage')
          .select('company_id, user_id, asked_at')
          .eq('company_id', input.companyId)
          .eq('user_id', input.userId)
          .gte('asked_at', dayFrom),
        // Added up in the database: a read returns at most 1,000 rows.
        db.rpc('nova_spend_since', { p_company_id: input.companyId, p_from: input.monthFrom }),
      ]);
      if (asks.error) return fail('limitInputs.asks', asks.error);
      if (spend.error) return fail('limitInputs.spend', spend.error);
      // At most 200 a day get accepted (the daily limit), well under a read's 1,000 rows.
      const askRows = (asks.data ?? []) as { company_id: string; user_id: string; asked_at: string }[];
      return {
        previousAsksMs: askRows
          .filter((r) => r.company_id === input.companyId && r.user_id === input.userId)
          .map((r) => Date.parse(r.asked_at))
          .filter((t) => !Number.isNaN(t)),
        spentThisMonthMicroUsd: Number(spend.data ?? 0),
      };
    },
  };
}

/** Reads, by the signed-in person's client: the policies decide which chats come back. */
export function conversationReads(db: Db) {
  return {
    /**
     * The chats the signed-in person may read, newest first, 20 at a time; hidden ones only when asked
     * (only their own come back). Pass `userId` for one person's chats: an owner or admin can read
     * everyone's shown chats (Arnav: "The person + owner/admins"), so "my chats" names the person.
     */
    async conversations(
      companyId: string,
      options: { userId?: string; hidden?: boolean; limit?: number } = {},
    ): Promise<Conversation[]> {
      let query = db.from('conversations').select(CONVERSATION_COLUMNS).eq('company_id', companyId);
      if (options.userId !== undefined) query = query.eq('user_id', options.userId);
      query = options.hidden ? query.not('hidden_at', 'is', null) : query.is('hidden_at', null);
      const { data, error } = await query
        .order('last_message_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(Math.min(Math.max(1, options.limit ?? CONVERSATIONS_PAGE), 100));
      if (error) return fail('conversations', error);
      return ((data ?? []) as ConversationRow[])
        .filter(
          (r) => r.company_id === companyId && (options.userId === undefined || r.user_id === options.userId),
        )
        .map(toConversation);
    },

    /** One chat's messages, oldest first (for the screen, and as Nova's history and earlier fact packs). */
    async messages(companyId: string, conversationId: string): Promise<ConversationMessage[]> {
      const { data, error } = await db
        .from('conversation_messages')
        .select(MESSAGE_COLUMNS)
        .eq('company_id', companyId)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true });
      if (error) return fail('messages', error);
      return ((data ?? []) as ConversationMessageRow[])
        .filter((r) => r.company_id === companyId && r.conversation_id === conversationId)
        .map(toMessage);
    },
  };
}

export { novaUsageReads, type NovaAnswerQuality, type NovaQuestion } from './usage';
