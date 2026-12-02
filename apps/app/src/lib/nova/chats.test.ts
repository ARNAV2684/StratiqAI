/**
 * S11.4.1 · Earlier chats, at Arnav's seam (2 Dec 2026, multiple choice): "Chats: list, reopen, delete".
 * The fake database answers as the real policies do (pgTAP 0020): a person reads their own chats, shown or
 * deleted; an owner or admin also reads everyone's shown chats.
 */
import { describe, expect, it } from 'vitest';
import type { Conversation, ConversationMessage } from '@stratiq/db/conversations';
import { deleteChat, listChats, openChat, restoreChat, type ChatsDeps } from './chats';

const CO = 'c0000000-0000-4000-8000-000000000001';
const ME = 'aaaaaaaa-0000-4000-8000-000000000001';
const THEM = 'bbbbbbbb-0000-4000-8000-000000000002';
const id = (n: number) => `cccccccc-0000-4000-8000-00000000000${n}`;

function chat(
  n: number,
  userId: string,
  lastMessageAt: string,
  hiddenAt: string | null = null,
): Conversation {
  return { id: id(n), title: `Chat ${n}`, userId, createdAt: lastMessageAt, lastMessageAt, hiddenAt };
}

const ANSWER = {
  kind: 'answer',
  text: 'Your money lasts until November 2027.',
  sources: { runIds: ['run_1'], factIds: [], rows: [] },
  dataAsOf: '2026-11-19',
  lastSyncedAt: null,
  missing: [],
  confidence: 'lower',
  steps: [],
  tiles: [],
  suggestions: [],
  meta: {
    model: 'standin',
    standIn: true,
    promptVersion: 'system.v2',
    steps: 1,
    toolCalls: [{ name: 'get_metric', input: {}, ok: true, runId: 'run_1' }],
    usage: { inputTokens: 0, outputTokens: 0 },
    costMicroUsd: 0,
    durationMs: 5,
    checker: { attempts: 1, passedFirstTime: true },
  },
};

function fake(opts: { me?: string; admin?: boolean } = {}) {
  const me = opts.me ?? ME;
  const chats = [
    chat(1, ME, '2026-12-01T09:00:00Z'),
    chat(2, ME, '2026-12-02T09:00:00Z'),
    chat(3, THEM, '2026-12-02T10:00:00Z'),
    chat(4, ME, '2026-11-30T09:00:00Z', '2026-12-01T00:00:00Z'),
  ];
  const messages: Record<string, ConversationMessage[]> = {
    [id(2)]: [
      {
        id: 'm1',
        role: 'user',
        content: 'How long is my runway?',
        answer: null,
        factPacks: null,
        runIds: null,
        createdAt: '2026-12-02T09:00:00Z',
      },
      {
        id: 'm2',
        role: 'assistant',
        content: ANSWER.text,
        answer: ANSWER as never,
        factPacks: [],
        runIds: ['run_1'],
        createdAt: '2026-12-02T09:00:01Z',
      },
    ],
    [id(3)]: [
      {
        id: 'm3',
        role: 'user',
        content: 'Their question',
        answer: null,
        factPacks: null,
        runIds: null,
        createdAt: '2026-12-02T10:00:00Z',
      },
    ],
  };
  const canRead = (c: Conversation) => c.userId === me || (!!opts.admin && !c.hiddenAt);
  const hid: string[] = [];
  const restored: string[] = [];
  const deps: ChatsDeps = {
    member: { userId: me, companyId: CO },
    reads: {
      async conversations(companyId, o) {
        return chats
          .filter((c) => companyId === CO && canRead(c))
          .filter((c) => o.userId === undefined || c.userId === o.userId)
          .filter((c) => (o.hidden ? !!c.hiddenAt : !c.hiddenAt))
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
      },
      async messages(companyId, conversationId) {
        const c = chats.find((x) => x.id === conversationId);
        return companyId === CO && c && canRead(c) ? (messages[conversationId] ?? []) : [];
      },
      async isOwn(companyId, o) {
        return chats.some(
          (c) =>
            companyId === CO &&
            canRead(c) &&
            c.id === o.conversationId &&
            c.userId === o.userId &&
            !!c.hiddenAt === o.hidden,
        );
      },
    },
    writes: {
      async hideConversation({ conversationId }) {
        hid.push(conversationId);
        return true;
      },
      async restoreConversation({ conversationId }) {
        restored.push(conversationId);
        return true;
      },
    },
  };
  return { deps, hid, restored };
}

describe('earlier chats', () => {
  it('lists only the person’s own shown chats, newest first, even for an owner', async () => {
    const { deps } = fake({ admin: true });
    const r = await listChats(deps);
    expect(r.ok && r.body.chats.map((c) => c.title)).toEqual(['Chat 2', 'Chat 1']);
  });

  it('reopens a chat with its question and the saved answer, without the bookkeeping', async () => {
    const { deps } = fake();
    const r = await openChat(deps, id(2));
    if (!r.ok) throw new Error('refused');
    expect(r.body.messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'How long is my runway?'],
      ['assistant', 'Your money lasts until November 2027.'],
    ]);
    expect(r.body.messages[1]!.answer?.meta).toEqual({
      model: 'standin',
      standIn: true,
      promptVersion: 'system.v2',
    });
    expect(r.body.messages[1]!.answer).not.toHaveProperty('meta.toolCalls');
  });

  // S11.4.5 (chunk J): the person's earlier thumb comes back with its answer, and only theirs is asked for.
  it('reopens a chat with the person’s own thumbs on its answers', async () => {
    const { deps } = fake();
    const asked: [string, string, string[]][] = [];
    deps.reads.ratings = async (c, u, ids) => {
      asked.push([c, u, ids]);
      return new Map(ids.map((i) => [i, 'down' as const]));
    };
    const r = await openChat(deps, id(2));
    if (!r.ok) throw new Error('refused');
    const answer = r.body.messages.find((m) => m.role === 'assistant')!;
    expect(answer.rating).toBe('down');
    expect(r.body.messages.find((m) => m.role === 'user')).not.toHaveProperty('rating');
    expect(asked).toEqual([[CO, deps.member!.userId, [answer.id]]]);
  });

  it('a chat still reopens, without thumbs, when the thumbs can’t be read', async () => {
    const { deps } = fake();
    deps.reads.ratings = async () => {
      throw new Error('nova-review: ratings could not be read');
    };
    const r = await openChat(deps, id(2));
    if (!r.ok) throw new Error('refused');
    expect(r.body.messages.map((m) => m.text)).toEqual([
      'How long is my runway?',
      'Your money lasts until November 2027.',
    ]);
    expect(r.body.messages.find((m) => m.role === 'assistant')).not.toHaveProperty('rating');
  });

  it('someone else’s chat is not found for a member; an owner or admin may read it (Arnav: "The person + owner/admins")', async () => {
    expect((await openChat(fake().deps, id(3))).status).toBe(404);
    expect((await openChat(fake({ admin: true }).deps, id(3))).status).toBe(200);
  });

  it('deletes only the person’s own chat; an owner can’t delete someone else’s', async () => {
    const mine = fake();
    expect((await deleteChat(mine.deps, id(2))).status).toBe(200);
    expect(mine.hid).toEqual([id(2)]);
    const owner = fake({ admin: true });
    expect((await deleteChat(owner.deps, id(3))).status).toBe(404);
    expect(owner.hid).toEqual([]);
  });

  it('brings back only the person’s own deleted chat', async () => {
    const f = fake();
    expect((await restoreChat(f.deps, id(4))).status).toBe(200);
    expect(f.restored).toEqual([id(4)]);
    expect((await restoreChat(f.deps, id(2))).status).toBe(404); // not deleted
    expect((await restoreChat(f.deps, id(3))).status).toBe(404); // not theirs
  });

  it('refuses the signed-out, someone in no company, and an id that is not an id', async () => {
    const { deps } = fake();
    expect((await listChats({ ...deps, member: null })).status).toBe(401);
    expect((await listChats({ ...deps, member: { userId: ME, companyId: null } })).status).toBe(403);
    expect((await openChat(deps, 'nope')).status).toBe(400);
    expect((await deleteChat(deps, 'nope')).status).toBe(400);
  });
});
