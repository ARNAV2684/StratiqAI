// S12.3.5 · "Once per chat" (Arnav, 4 Dec 2026): the chat store tells Nova which memories this chat's answers
// already asked "Is it no longer true?" about. Read over all the chat's messages, beyond the newest 12 that go
// with the question; only Nova's answers and only that question count; the history it sends is unchanged.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ messages: vi.fn() }));
vi.mock('@stratiq/jobs', () => ({
  inngest: { send: vi.fn() },
  MEMORY_CAPTURE_EVENT: 'memory/question.answered',
}));
vi.mock('@stratiq/db/conversations', () => ({
  conversationReads: () => ({ messages: mocks.messages }),
  conversationWrites: () => ({}),
}));
vi.mock('@stratiq/db/connectors', () => ({ getQuickBooksConnection: vi.fn(), getStripeConnection: vi.fn() }));

const { memberChatStore } = await import('./member-store');
const { HISTORY_TURNS } = await import('./limits');

const CO = 'c0000000-0000-4000-8000-00000000000a';
const CHAT = 'd0000000-0000-4000-8000-000000000001';
const OLD = '10000000-0000-4000-8000-000000000001';
const NEW = '10000000-0000-4000-8000-000000000002';
const OTHER = '10000000-0000-4000-8000-000000000003';
const db = {} as never;

let n = 0;
const msg = (role: 'user' | 'assistant', memory?: { action: string; memoryId: unknown }) => ({
  id: `e0000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  role,
  content: `${role} ${n}`,
  answer: role === 'assistant' ? (memory ? { memory } : {}) : memory ? { memory } : null,
  factPacks: null,
  runIds: null,
  createdAt: '2026-12-04T10:00:00Z',
});

const store = () =>
  memberChatStore({
    userDb: db,
    serverDb: db,
    companyId: CO,
    userId: 'a0000000-0000-4000-8000-000000000001',
  });

describe('which memories this chat already asked about (S12.3.5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    n = 0;
  });

  it('collects them from Nova’s answers over the whole chat, beyond the newest messages', async () => {
    const all = [
      msg('user'),
      msg('assistant', { action: 'confirm_no_longer_true', memoryId: OLD }),
      ...Array.from({ length: HISTORY_TURNS + 4 }, (_, i) => msg(i % 2 === 0 ? 'user' : 'assistant')),
      msg('user'),
      msg('assistant', { action: 'confirm_no_longer_true', memoryId: NEW }),
      msg('assistant', { action: 'confirm_no_longer_true', memoryId: NEW }),
    ];
    mocks.messages.mockResolvedValue(all);
    const turns = await store().turns(CHAT);
    expect(mocks.messages).toHaveBeenCalledExactlyOnceWith(CO, CHAT);
    // The first question is outside the newest 12, and still counts; each id once.
    expect(turns.askedMemoryIds).toEqual([OLD, NEW]);
  });

  it('ignores the founder’s own messages, other memory actions and malformed ones', async () => {
    mocks.messages.mockResolvedValue([
      msg('user', { action: 'confirm_no_longer_true', memoryId: OTHER }),
      msg('assistant', { action: 'confirm_forget', memoryId: OTHER }),
      msg('assistant', { action: 'ended', memoryId: OTHER }),
      msg('assistant', { action: 'confirm_no_longer_true', memoryId: 42 }),
      msg('assistant'),
    ]);
    expect((await store().turns(CHAT)).askedMemoryIds).toEqual([]);
  });

  it('the history sent with the question is still only the newest messages', async () => {
    const all = Array.from({ length: HISTORY_TURNS + 6 }, (_, i) => msg(i % 2 === 0 ? 'user' : 'assistant'));
    mocks.messages.mockResolvedValue(all);
    const turns = await store().turns(CHAT);
    expect(turns.history).toEqual(all.slice(-HISTORY_TURNS).map((m) => ({ role: m.role, text: m.content })));
  });
});
