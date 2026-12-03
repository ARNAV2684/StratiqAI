// S12.2.1 · After each saved answer, the chat store asks the capture job to read the question: ids only, never
// for the practice company (captureMemories off) or a memory command's reply, and a failed send never fails
// the answer (coordinator's conditions, 4 Dec 2026).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  addQuestion: vi.fn(async () => 'e0000000-0000-4000-8000-000000000001'),
  addAnswer: vi.fn(async () => 'e0000000-0000-4000-8000-000000000002'),
}));
vi.mock('@stratiq/jobs', () => ({
  inngest: { send: mocks.send },
  MEMORY_CAPTURE_EVENT: 'memory/question.answered',
}));
vi.mock('@stratiq/db/conversations', () => ({
  conversationReads: () => ({}),
  conversationWrites: () => ({ addQuestion: mocks.addQuestion, addAnswer: mocks.addAnswer }),
}));
vi.mock('@stratiq/db/connectors', () => ({ getQuickBooksConnection: vi.fn(), getStripeConnection: vi.fn() }));

const { memberChatStore } = await import('./member-store');

const CO = 'c0000000-0000-4000-8000-00000000000a';
const CHAT = 'd0000000-0000-4000-8000-000000000001';
const db = {} as never;

const answer = (model = 'stand-in') =>
  ({
    conversationId: CHAT,
    text: 'An answer.',
    answer: { meta: { model } },
    factPacks: [],
    runIds: [],
  }) as never;

const store = (captureMemories?: boolean) =>
  memberChatStore({
    userDb: db,
    serverDb: db,
    companyId: CO,
    userId: 'a0000000-0000-4000-8000-000000000001',
    ...(captureMemories === undefined ? {} : { captureMemories }),
  });

describe('the chat store asks for suggestions after an answer (S12.2.1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.send.mockResolvedValue({ ids: ['x'] });
  });

  it('sends the question’s id, and ids only', async () => {
    const s = store(true);
    await s.addQuestion(CHAT, 'We plan to hire two engineers in March.');
    expect(await s.addAnswer(answer())).toBe('e0000000-0000-4000-8000-000000000002');
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
      name: 'memory/question.answered',
      data: { companyId: CO, conversationId: CHAT, messageId: 'e0000000-0000-4000-8000-000000000001' },
    });
    expect(JSON.stringify(mocks.send.mock.calls)).not.toMatch(/engineer|March|An answer/i);
  });

  it('never for the practice company (off by default), or a memory command’s reply', async () => {
    for (const s of [store(), store(false)]) {
      await s.addQuestion(CHAT, 'We plan to hire two engineers in March.');
      await s.addAnswer(answer());
    }
    const s = store(true);
    await s.addQuestion(CHAT, 'Remember that we sell annual plans only.');
    await s.addAnswer(answer('memory-command'));
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('a failed send never fails the answer', async () => {
    mocks.send.mockRejectedValueOnce(new Error('inngest is down'));
    const s = store(true);
    await s.addQuestion(CHAT, 'We plan to hire two engineers in March.');
    expect(await s.addAnswer(answer())).toBe('e0000000-0000-4000-8000-000000000002');
  });
});
