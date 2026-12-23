// S12.2.3 · Nova's chat route gives memory commands only to a signed-in member of a real company, built for
// that person: the practice tour and the practice company get none (coordinator's conditions, 3 Dec 2026).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRACTICE_CO_ID } from '@/lib/run/company-run';
import type { MemoryPauseState } from '@stratiq/db/memories';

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
  pauseRead: vi.fn<(companyId: string) => Promise<MemoryPauseState>>(async () => ({
    paused: false,
    changedAt: null,
    changedBy: null,
  })),
  memberChatStore: vi.fn<(input: unknown) => object>(() => ({})),
  decisionOutcomes: vi.fn((_db: unknown) => ({ list: async () => ({ outcomes: [] }) })),
  env: {} as Record<string, string>,
  storedFingerprints: vi.fn((input: unknown) => ({
    match: async () => [],
    save: async () => {},
    built: input,
  })),
}));
vi.mock('@/env', () => ({ env: () => mocks.env }));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => userDb }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}), clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/rate-limit', () => ({
  limiter: () => ({ check: async () => ({ allowed: true, retryAfterSeconds: 0 }) }),
}));
vi.mock('@/lib/nova/model', () => ({ novaModel: async () => ({ id: 'stand-in', standIn: true }) }));
vi.mock('@/lib/nova/member-store', () => ({
  memberChatStore: mocks.memberChatStore,
  connectionSyncStatus: () => ({}),
}));
vi.mock('@/lib/nova/ask-flow', () => ({ INTERNAL_MESSAGE: 'x', prepareAsk: mocks.prepareAsk }));
vi.mock('@stratiq/db/memories', async (original) => ({
  ...(await original<typeof import('@stratiq/db/memories')>()),
  memoryCommandDeps: mocks.memoryCommandDeps,
  memoryRecallDeps: mocks.memoryRecallDeps,
  memoryPause: () => ({ read: mocks.pauseRead }),
  decisionOutcomes: mocks.decisionOutcomes,
  storedFingerprints: mocks.storedFingerprints,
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
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { role: 'viewer', company_id: OWN } });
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

  it('S12.5.1 · a saved what-if’s outcome is read as the person, never by the server’s own client', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { role: 'viewer', company_id: OWN } });
    await post();
    expect(mocks.decisionOutcomes).toHaveBeenCalledExactlyOnceWith(userDb);
    mocks.decisionOutcomes.mockClear();
    await post(true);
    expect(mocks.decisionOutcomes).not.toHaveBeenCalled();
  });

  it('the practice company gets none', async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: ME },
      membership: { role: 'viewer', company_id: PRACTICE_CO_ID },
    });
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

describe('pause memory reaches the chat (S12.4.2; Arnav, 4 Dec 2026: "Both", "The whole company")', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createAdminClient.mockReturnValue(serverDb);
    mocks.prepareAsk.mockResolvedValue({ kind: 'refused', status: 400, body: { ok: false } });
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { role: 'viewer', company_id: OWN } });
  });

  const captures = () =>
    (mocks.memberChatStore.mock.calls.at(-1)![0] as { captureMemories: boolean }).captureMemories;

  it('not paused: recall and capture exactly as before', async () => {
    await post();
    expect(mocks.pauseRead).toHaveBeenCalledWith(OWN);
    expect(handed().recall).toEqual({ recall: { userDb, companyId: OWN } });
    expect(captures()).toBe(true);
  });

  it('paused: no recall and no capture; memory commands stay (forget still works)', async () => {
    mocks.pauseRead.mockResolvedValueOnce({ paused: true, changedAt: '2026-12-04T10:00:00Z', changedBy: ME });
    await post();
    expect(handed().recall).toBeUndefined();
    expect(captures()).toBe(false);
    expect(handed().memory).toBeDefined();
  });

  it('a failed read counts as paused: nothing from memory is used when we can’t tell', async () => {
    mocks.pauseRead.mockRejectedValueOnce(new Error('readMemoryPause: the database refused it'));
    await post();
    expect(handed().recall).toBeUndefined();
    expect(captures()).toBe(false);
  });

  it('the practice company reads no switch', async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: ME },
      membership: { role: 'viewer', company_id: PRACTICE_CO_ID },
    });
    await post();
    expect(mocks.pauseRead).not.toHaveBeenCalled();
  });
});

describe('the gte-small step: real fingerprints only when switched on', () => {
  const GTE = {
    NOVA_FINGERPRINTER: 'gte-small',
    NEXT_PUBLIC_SUPABASE_URL: 'https://project.example.test',
    SUPABASE_SECRET_KEY: 'fake-key-for-tests',
  };
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.env = {};
    mocks.createAdminClient.mockReturnValue(serverDb);
    mocks.prepareAsk.mockResolvedValue({ kind: 'refused', status: 400, body: { ok: false } });
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { role: 'viewer', company_id: OWN } });
  });

  it('switch off (unset or "stand-in"): recall is exactly as before, with no fingerprinter and nothing stored', async () => {
    for (const env of [{}, { NOVA_FINGERPRINTER: 'stand-in' }] as Record<string, string>[]) {
      mocks.env = env;
      await post();
      expect(handed().recall).toEqual({ recall: { userDb, companyId: OWN } });
    }
    expect(mocks.storedFingerprints).not.toHaveBeenCalled();
  });

  it('switch on: gte-small, with fingerprints matched as the person and saved by the server acting for them', async () => {
    mocks.env = GTE;
    await post();
    const recall = handed().recall as { fingerprinter: { model: string }; stored: { built: unknown } };
    expect(recall.fingerprinter.model).toBe('gte-small');
    expect(mocks.storedFingerprints).toHaveBeenCalledExactlyOnceWith({ userDb, serverDb, companyId: OWN });
    expect(recall.stored.built).toEqual({ userDb, serverDb, companyId: OWN });
  });

  it('switch on: still nothing for the practice tour, the practice company, or while memory is paused', async () => {
    mocks.env = GTE;
    await post(true);
    expect(handed().recall).toBeUndefined();
    mocks.getSession.mockResolvedValue({
      user: { id: ME },
      membership: { role: 'viewer', company_id: PRACTICE_CO_ID },
    });
    await post();
    expect(handed().recall).toBeUndefined();
    mocks.getSession.mockResolvedValue({ user: { id: ME }, membership: { role: 'viewer', company_id: OWN } });
    mocks.pauseRead.mockResolvedValueOnce({ paused: true, changedAt: '2026-12-04T10:00:00Z', changedBy: ME });
    await post();
    expect(handed().recall).toBeUndefined();
    expect(mocks.storedFingerprints).not.toHaveBeenCalled();
  });
});
