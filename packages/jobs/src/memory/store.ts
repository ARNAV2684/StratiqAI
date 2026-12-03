/**
 * S12.2.1 · The capture job's reads and writes. Reads use the server's own client; each suggestion is written by
 * a server client naming the chat's owner (`x-sq-actor`), so the audit log names them. That id is read from
 * the chat in the database, never taken from the event. Every query names the company; the database still
 * checks a suggestion goes only to someone who can keep it.
 */
import type { Db } from '@stratiq/db';
import { memoryReads, memoryWrites } from '@stratiq/db/memories';
import { standInCapturer } from './capture';
import type { CaptureJobDeps, MemoryCaptureRequest } from './job';

export function captureJobDeps(db: Db, dbFor: (actorId: string) => Db): CaptureJobDeps {
  const reads = memoryReads(db);
  return {
    capturer: standInCapturer(),
    async question(request: MemoryCaptureRequest) {
      const { data: chat, error: chatError } = await db
        .from('conversations')
        .select('id, company_id, user_id, hidden_at')
        .eq('company_id', request.companyId)
        .eq('id', request.conversationId)
        .maybeSingle();
      if (chatError) throw chatError;
      if (!chat || chat.company_id !== request.companyId || chat.hidden_at !== null) return null;
      const { data: message, error } = await db
        .from('conversation_messages')
        .select('id, conversation_id, company_id, role, content')
        .eq('company_id', request.companyId)
        .eq('conversation_id', request.conversationId)
        .eq('id', request.messageId)
        .maybeSingle();
      if (error) throw error;
      if (!message || message.role !== 'user' || message.conversation_id !== request.conversationId)
        return null;
      return { chatUserId: chat.user_id, text: message.content };
    },
    async known(companyId) {
      const [kept, suggested] = await Promise.all([
        reads.list({ companyId, show: 'kept' }),
        reads.list({ companyId, show: 'suggestions' }),
      ]);
      return [...kept, ...suggested].flatMap((m) => (m.body ? [m.body] : []));
    },
    propose: (input) =>
      memoryWrites(dbFor(input.chatUserId)).propose({
        companyId: input.companyId,
        chatUserId: input.chatUserId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        quote: input.sentence,
        confidence: input.confidence,
        memory: { kind: input.kind, body: input.sentence },
      }),
  };
}
