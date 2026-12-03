// S12.2.3 · Nova's chat route gives memory commands only to a signed-in member of a real company, built for
// that person: the practice tour and the practice company get none (coordinator's conditions, 3 Dec 2026).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';
const userDb = { who: 'the person' };
const serverDb = { who: 'the server, acting for the person' };

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createAdminClient: vi.fn(),
  prepareAsk: vi.fn(),
  memoryCommandDeps: vi.fn((input: unknown) => ({ built: input })),
  memoryRecallDeps: vi.fn((input: unknown) => ({ recall: input })),
}));
vi.mock('@/env', () => ({ env: () => ({}) }));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => userDb }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}), clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/rate-limit', () => ({
  limiter: () => ({ check: async () => ({ allowed: true, retryAfterSeconds: 0 }) }),
}));
vi.mock('@/lib/nova/model', () => ({ novaModel: async () => ({ id: 'stand-in', standIn: true }) }));
vi.mock('@/lib/nova/member-store', () => ({ memberChatStore: () => ({}), connectionSyncStatus: () => ({}) }));
vi.mock('@/lib/nova/ask-flow', () => ({ INTERNAL_MESSAGE: 'x', prepareAsk: mocks.prepareAsk }));
vi.mock('@stratiq/db/memories', async (original) => ({
  ...(await original<typeof import('@stratiq/db/memories')>()),
  memoryCommandDeps: mocks.memoryCommandDeps,
  memoryRecallDeps: mocks.memoryRecallDeps,
}));

const { POST } = await import('./route');

const post = (practice = false) =>
  POST(
    new Request(`http://localhost/api/nova/ask${practice ? '?practice=1' : ''}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost' },
      body: JSON.stringify({ question: 'Remember that we sell annual plans only.' }),
    }),
  );

/** The deps the route handed to the chat flow. */
const handed = () =>
  mocks.prepareAsk.mock.calls.at(-1)![1] as { mode: string; memory?: unknown; recall?: unknown };

describe('memory commands reach the chat flow only for a real company (S12.2.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createAdminClient.mockReturnValue(serverDb);
    mocks.prepareAsk.mockResolvedValue({ kind: 'refused', status: 400, body: { ok: false } });
  });

  it('a member of a real company: built for them, writes by the server acting for them', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { company_id: OWN } });
    await post();
    expect(mocks.createAdminClient).toHaveBeenCalledWith({ userId: ME, context: {} });
    expect(mocks.memoryCommandDeps).toHaveBeenCalledExactlyOnceWith({
      userDb,
      serverDb,
      companyId: OWN,
      userId: ME,
    });
    expect(handed().memory).toBeDefined();
    // S12.3.3 · Recall reads as the person, in their own company only.
    expect(mocks.memoryRecallDeps).toHaveBeenCalledExactlyOnceWith({ userDb, companyId: OWN });
    expect(handed().recall).toEqual({ recall: { userDb, companyId: OWN } });
  });

  it('the practice company gets none', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { company_id: PRACTICE_CO_ID } });
    await post();
    expect(mocks.memoryCommandDeps).not.toHaveBeenCalled();
    expect(handed().memory).toBeUndefined();
    expect(mocks.memoryRecallDeps).not.toHaveBeenCalled();
    expect(handed().recall).toBeUndefined();
  });

  it('the practice tour gets none, and no database client is made', async () => {
    await post(true);
    expect(handed().mode).toBe('practice');
    expect(handed().memory).toBeUndefined();
    expect(handed().recall).toBeUndefined();
    expect(mocks.memoryCommandDeps).not.toHaveBeenCalled();
    expect(mocks.memoryRecallDeps).not.toHaveBeenCalled();
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it('someone signed out, or in no company, gets none', async () => {
    for (const session of [null, { user: { id: ME }, membership: null }]) {
      mocks.getSession.mockResolvedValue(session);
      await post();
      expect(handed().memory).toBeUndefined();
      expect(handed().recall).toBeUndefined();
    }
    expect(mocks.memoryCommandDeps).not.toHaveBeenCalled();
    expect(mocks.memoryRecallDeps).not.toHaveBeenCalled();
  });
});
