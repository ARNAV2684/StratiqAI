import 'server-only';
/**
 * S11.4.1 · Earlier chats: list, reopen, delete and bring back (the routes are `app/api/nova/chats/…`).
 *
 * Arnav's choices (30 Nov 2026): a chat is read by "The person + owner/admins"; deleting is "Hidden, kept 30
 * days". The lists show **the person's own** chats ("my chats", newest first); only the person can delete or
 * bring back their own. Reads go through the person's own client, so the database's policies decide what comes
 * back; deleting and bringing back go through the server's client acting for the person, after checking the
 * chat is theirs.
 */
import type { Answer } from '@stratiq/ai';
import type { Conversation, ConversationMessage } from '@stratiq/db/conversations';
import { toNovaAnswer } from './ask-flow';
import type { ChatMessageView, ChatRefusal, ChatSummary } from './chat-types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Member = { userId: string; companyId: string | null } | null;

export interface ChatsDeps {
  member: Member;
  /** The person's own client (`conversationReads`). */
  reads: {
    conversations(
      companyId: string,
      options: { userId?: string; hidden?: boolean; limit?: number },
    ): Promise<Conversation[]>;
    messages(companyId: string, conversationId: string): Promise<ConversationMessage[]>;
    /** True when the chat is the person's own and is (or isn't) deleted, however many chats they have. */
    isOwn(
      companyId: string,
      input: { userId: string; conversationId: string; hidden: boolean },
    ): Promise<boolean>;
    /** S11.4.5: the person's own thumbs on these answers, to show them again. */
    ratings?(companyId: string, userId: string, messageIds: string[]): Promise<Map<string, 'up' | 'down'>>;
  };
  /** The server's client acting for the person (`conversationWrites`). */
  writes: {
    hideConversation(input: { companyId: string; conversationId: string }): Promise<boolean>;
    restoreConversation(input: { companyId: string; conversationId: string }): Promise<boolean>;
  };
}

export type ChatsResult<T> =
  { ok: true; status: 200; body: T } | { ok: false; status: 400 | 401 | 403 | 404; body: ChatRefusal };

const no = (status: 400 | 401 | 403 | 404, code: string, message: string): ChatsResult<never> => ({
  ok: false,
  status,
  body: { ok: false, code, message },
});

function company(member: Member): ChatsResult<never> | { companyId: string; userId: string } {
  if (!member) return no(401, 'signed_out', 'Sign in first.');
  if (!member.companyId) return no(403, 'no_company', 'You’re not part of a company yet.');
  return { companyId: member.companyId, userId: member.userId };
}

const isRefusal = (x: unknown): x is ChatsResult<never> =>
  typeof x === 'object' && x !== null && 'status' in x;

/** How many earlier chats a list shows. The drawer shows the first three (Arnav, 2 Dec 2026). */
export const CHATS_LIST_LIMIT = 50;

export async function listChats(deps: ChatsDeps): Promise<ChatsResult<{ ok: true; chats: ChatSummary[] }>> {
  const who = company(deps.member);
  if (isRefusal(who)) return who;
  const rows = await deps.reads.conversations(who.companyId, { userId: who.userId, limit: CHATS_LIST_LIMIT });
  return {
    ok: true,
    status: 200,
    body: {
      ok: true,
      chats: rows
        .filter((c) => c.userId === who.userId && !c.hiddenAt)
        .map((c) => ({ id: c.id, title: c.title, lastMessageAt: c.lastMessageAt })),
    },
  };
}

/** An answer saved by the pipeline, as the screen reads it. A saved row that isn't an answer shows as text. */
function answerOf(m: ConversationMessage): ChatMessageView['answer'] {
  if (m.role !== 'assistant' || !m.answer || typeof m.answer !== 'object' || Array.isArray(m.answer))
    return null;
  const a = m.answer as unknown as Answer;
  return a.meta && typeof a.kind === 'string' ? toNovaAnswer(a) : null;
}

export async function openChat(
  deps: ChatsDeps,
  conversationId: string,
): Promise<ChatsResult<{ ok: true; id: string; messages: ChatMessageView[] }>> {
  const who = company(deps.member);
  if (isRefusal(who)) return who;
  if (!UUID.test(conversationId)) return no(400, 'bad_request', 'That chat couldn’t be found.');
  const messages = await deps.reads.messages(who.companyId, conversationId);
  // A chat always holds its first question: none back means it isn't there, or isn't this person's to read.
  if (messages.length === 0)
    return no(404, 'no_such_chat', 'That chat couldn’t be found. It may have been deleted.');
  const answers = messages.filter((m) => m.role === 'assistant').map((m) => m.id);
  // The thumbs are extra: a chat still reopens without them if they can't be read.
  const rated = deps.reads.ratings
    ? await deps.reads
        .ratings(who.companyId, who.userId, answers)
        .catch(() => new Map<string, 'up' | 'down'>())
    : new Map<string, 'up' | 'down'>();
  return {
    ok: true,
    status: 200,
    body: {
      ok: true,
      id: conversationId,
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        text: m.content,
        answer: answerOf(m),
        ...(rated.has(m.id) ? { rating: rated.get(m.id) } : {}),
      })),
    },
  };
}

const ownChat = (deps: ChatsDeps, who: { companyId: string; userId: string }, id: string, hidden: boolean) =>
  deps.reads.isOwn(who.companyId, { userId: who.userId, conversationId: id, hidden });

/** "Delete this chat": hidden at once, kept 30 days, then removed. Only the person's own. */
export async function deleteChat(
  deps: ChatsDeps,
  conversationId: string,
): Promise<ChatsResult<{ ok: true }>> {
  const who = company(deps.member);
  if (isRefusal(who)) return who;
  if (!UUID.test(conversationId)) return no(400, 'bad_request', 'That chat couldn’t be found.');
  if (!(await ownChat(deps, who, conversationId, false)))
    return no(404, 'no_such_chat', 'That chat couldn’t be found. It may have been deleted.');
  const hid = await deps.writes.hideConversation({ companyId: who.companyId, conversationId });
  return hid
    ? { ok: true, status: 200, body: { ok: true } }
    : no(404, 'no_such_chat', 'That chat was already deleted.');
}

/** Bring a deleted chat back, within its 30 days. Only the person's own. */
export async function restoreChat(
  deps: ChatsDeps,
  conversationId: string,
): Promise<ChatsResult<{ ok: true }>> {
  const who = company(deps.member);
  if (isRefusal(who)) return who;
  if (!UUID.test(conversationId)) return no(400, 'bad_request', 'That chat couldn’t be found.');
  if (!(await ownChat(deps, who, conversationId, true)))
    return no(404, 'no_such_chat', 'That chat can’t be brought back any more.');
  const back = await deps.writes.restoreConversation({ companyId: who.companyId, conversationId });
  return back
    ? { ok: true, status: 200, body: { ok: true } }
    : no(404, 'no_such_chat', 'That chat can’t be brought back any more.');
}
