import 'server-only';
/**
 * S11.4.1 · The saved-chat tables for one signed-in person (`@stratiq/db/conversations`, S11.5.1), and the
 * connections' last sync times for Nova's reader.
 *
 * - Reads go through the person's own client, so the database's policies decide what comes back.
 * - Writes go through the server's client acting for the person (`x-sq-actor`): only the server writes these
 *   tables, and the database checks the person is the chat's and is still in the company.
 */
import { MEMORY_COMMAND_MODEL, budgetMonth, type Answer, type FactPack, type SyncSource } from '@stratiq/ai';
import { onlyCompanyRows, type Db, type Json } from '@stratiq/db';
import { conversationReads, conversationWrites } from '@stratiq/db/conversations';
import { getQuickBooksConnection, getStripeConnection } from '@stratiq/db/connectors';
import { inngest, MEMORY_CAPTURE_EVENT } from '@stratiq/jobs';
import type { ChatStore } from './ask-flow';
import { HISTORY_TURNS } from './limits';

export function memberChatStore(input: {
  userDb: Db;
  serverDb: Db;
  companyId: string;
  userId: string;
  /** S12.2.1 · After each saved answer, Nova reads the question for memories to suggest (never on the practice company). */
  captureMemories?: boolean;
}): ChatStore {
  const { userDb, serverDb, companyId, userId, captureMemories } = input;
  let lastQuestionId: string | null = null;
  const reads = conversationReads(userDb);
  const writes = conversationWrites(serverDb);
  return {
    limitInputs: (now) => writes.limitInputs({ companyId, userId, now, monthFrom: budgetMonth(now).from }),
    async ownsShownChat(conversationId) {
      const { data, error } = await userDb
        .from('conversations')
        .select('id')
        .eq('company_id', companyId)
        .eq('id', conversationId)
        .eq('user_id', userId)
        .is('hidden_at', null)
        .maybeSingle();
      if (error) throw new Error('The chat could not be read');
      return !!data;
    },
    async turns(conversationId) {
      const all = await reads.messages(companyId, conversationId);
      // Only the newest messages go with the question, so a long chat can't grow each question's cost.
      const messages = all.slice(-HISTORY_TURNS);
      // S12.2.3 · The newest answer in this chat, so a yes or no answers only its one memory question.
      const lastAnswer = ([...messages].reverse().find((m) => m.role === 'assistant')?.answer ??
        null) as unknown as Answer | null;
      return {
        history: messages.map((m) => ({ role: m.role, text: m.content })),
        priorPacks: messages.flatMap((m) => (m.factPacks ?? []) as unknown as FactPack[]),
        lastAnswer,
        // S12.3.5 · "Once per chat" (Arnav, 4 Dec 2026): the memories this chat already asked about, ids only.
        askedMemoryIds: askedAbout(all),
      };
    },
    recordAsk: (model) => writes.recordAsk({ companyId, userId, model }),
    startConversation: (firstQuestion) => writes.startConversation({ companyId, userId, firstQuestion }),
    async addQuestion(conversationId, question) {
      lastQuestionId = await writes.addQuestion({ companyId, conversationId, question });
      return lastQuestionId;
    },
    async addAnswer(a) {
      const messageId = await writes.addAnswer({
        companyId,
        conversationId: a.conversationId,
        text: a.text,
        answer: a.answer as unknown as Json,
        factPacks: a.factPacks as unknown as Json[],
        runIds: a.runIds,
      });
      // S12.2.1 · A failed send never fails the answer; a memory command's reply is never read for more.
      if (captureMemories && lastQuestionId && a.answer.meta.model !== MEMORY_COMMAND_MODEL)
        await inngest
          .send({
            name: MEMORY_CAPTURE_EVENT,
            data: { companyId, conversationId: a.conversationId, messageId: lastQuestionId },
          })
          .catch(() => undefined);
      return messageId;
    },
    finishAsk: (f) => writes.finishAsk({ companyId, ...f }),
  };
}

/** What each source would unlock, said when it isn't connected (as the question bank's fixture says it). */
const UNLOCKS = {
  quickbooks: 'your spending, cash and runway',
  stripe: 'your subscription revenue, churn and customers',
} as const;

type ConnectionRow = { status: string; last_synced_at: string | null } | null;

/** A connection row as Nova reads it: connected, failing or not connected, with its last sync time. */
export function syncSourceOf(source: 'quickbooks' | 'stripe', row: ConnectionRow): SyncSource {
  const status: SyncSource['status'] =
    row?.status === 'connected' ? 'ok' : row?.status === 'error' ? 'failed' : 'not_connected';
  return { source, status, lastSyncedAt: row?.last_synced_at ?? null, unlocks: UNLOCKS[source] };
}

/**
 * The connections' sync times, so "data as of" and "how sure" use the real last sync (S11.8.2) rather than
 * the end of the run's "data as of" day. Read with the server's client, for the person's own company only,
 * as the Connections page and the app's data-age line read them. The database's policies don't apply to that
 * client, so each row is checked to be this company's before Nova hears of it (SEC5.B).
 */
export function connectionSyncStatus(serverDb: Db) {
  return async (companyId: string): Promise<SyncSource[]> => {
    const [quickbooks, stripe] = await Promise.all([
      getQuickBooksConnection(serverDb, companyId),
      getStripeConnection(serverDb, companyId),
    ]);
    onlyCompanyRows(
      'connectionSyncStatus',
      companyId,
      [quickbooks, stripe].filter((c) => c !== null),
    );
    return [syncSourceOf('quickbooks', quickbooks), syncSourceOf('stripe', stripe)];
  };
}

/** S12.3.5 · The memory ids this chat's answers asked "Is it no longer true?" about (their saved memory action). */
function askedAbout(messages: { role: string; answer: unknown }[]): string[] {
  const ids = new Set<string>();
  for (const m of messages) {
    const a = (m.answer as { memory?: { action?: unknown; memoryId?: unknown } } | null)?.memory;
    if (m.role === 'assistant' && a?.action === 'confirm_no_longer_true' && typeof a.memoryId === 'string')
      ids.add(a.memoryId);
  }
  return [...ids];
}
