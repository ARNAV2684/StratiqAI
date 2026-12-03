// S12.2.1 · The store writes each suggestion through a client naming the chat's owner, whose id it reads from
// the chat row in the database, never from the event; reads stay on the server's own client (coordinator's
// condition a, 4 Dec 2026).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  propose: vi.fn(async (_input: unknown) => 'f0000000-0000-4000-8000-000000000001'),
  writesFor: vi.fn(),
  list: vi.fn(async () => []),
}));
vi.mock('@stratiq/db/memories', () => ({
  memoryReads: () => ({ list: mocks.list }),
  memoryWrites: (db: unknown) => {
    mocks.writesFor(db);
    return { propose: mocks.propose };
  },
}));

const { captureJobDeps } = await import('./store');

const CO = 'c0000000-0000-4000-8000-00000000000a';
const CHAT = 'd0000000-0000-4000-8000-000000000001';
const MSG = 'e0000000-0000-4000-8000-000000000001';
const OWNER = 'a0000000-0000-4000-8000-000000000001';

/** A stand-in for the server client: answers the chat and message reads from fixed rows. */
function fakeDb(rows: { conversations?: unknown; conversation_messages?: unknown }) {
  return {
    from(table: 'conversations' | 'conversation_messages') {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: rows[table] ?? null, error: null }),
      };
      return q;
    },
  } as never;
}

describe('captureJobDeps', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the chat’s owner from the database', async () => {
    const db = fakeDb({
      conversations: { id: CHAT, company_id: CO, user_id: OWNER, hidden_at: null },
      conversation_messages: { id: MSG, conversation_id: CHAT, company_id: CO, role: 'user', content: 'x' },
    });
    const deps = captureJobDeps(db, vi.fn());
    expect(await deps.question({ companyId: CO, conversationId: CHAT, messageId: MSG })).toEqual({
      chatUserId: OWNER,
      text: 'x',
    });
  });

  it('a hidden chat, or a message that isn’t the founder’s, is not found', async () => {
    const hidden = fakeDb({
      conversations: { id: CHAT, company_id: CO, user_id: OWNER, hidden_at: '2026-12-01T00:00:00Z' },
    });
    const reply = fakeDb({
      conversations: { id: CHAT, company_id: CO, user_id: OWNER, hidden_at: null },
      conversation_messages: {
        id: MSG,
        conversation_id: CHAT,
        company_id: CO,
        role: 'assistant',
        content: 'x',
      },
    });
    for (const db of [hidden, reply]) {
      expect(
        await captureJobDeps(db, vi.fn()).question({ companyId: CO, conversationId: CHAT, messageId: MSG }),
      ).toBeNull();
    }
  });

  it('proposes through a client naming the chat’s owner, never the plain server client', async () => {
    const serverDb = fakeDb({});
    const ownerDb = { owner: true } as never;
    const dbFor = vi.fn((_actorId: string) => ownerDb);
    const deps = captureJobDeps(serverDb, dbFor);
    const id = await deps.propose({
      companyId: CO,
      chatUserId: OWNER,
      conversationId: CHAT,
      messageId: MSG,
      sentence: 'We sell annual plans only.',
      kind: 'context',
      confidence: 0.6,
    });
    expect(id).toBe('f0000000-0000-4000-8000-000000000001');
    expect(dbFor).toHaveBeenCalledExactlyOnceWith(OWNER);
    expect(mocks.writesFor).toHaveBeenCalledExactlyOnceWith(ownerDb);
    expect(mocks.propose).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: CO, chatUserId: OWNER, conversationId: CHAT, messageId: MSG }),
    );
  });
});
