// S12.2.4 · The save door remembers a saved decision as the signed-in person, for their own company, and a
// memory that fails never changes the save's reply (coordinator's conditions, 3 Dec 2026).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';
const EVENT = 'f0000000-0000-4000-8000-00000000000a';
const db = { pretend: 'the server client acting for the person' };

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createAdminClient: vi.fn(),
  saveWhatIf: vi.fn(),
  rememberDecision: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@stratiq/jobs', () => ({ saveWhatIf: mocks.saveWhatIf, saveWhatIfDeps: () => ({}) }));
vi.mock('@stratiq/db/memories', () => ({ rememberDecision: mocks.rememberDecision }));

const { POST } = await import('./route');

const saved = {
  status: 'saved',
  savedAfterVersion: null,
  version: 3,
  assumptionSetId: 's-3',
  engineRunId: 'r-3',
  decisionEventId: EVENT,
  changes: ['hires'],
  prediction: null,
};

// A different person and company in the body: the save and the memory must ignore them.
const post = () =>
  POST(
    new Request('http://localhost/api/what-if/save', {
      method: 'POST',
      body: JSON.stringify({
        whatIf: { hires: [] },
        reason: 'Hire 2 at $10k because the beta needs support',
        companyId: 'c0000000-0000-4000-8000-00000000000b',
        actorId: 'a0000000-0000-4000-8000-000000000009',
      }),
    }),
  );

describe('the save door remembers a saved decision (S12.2.4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: { id: ME },
      membership: { role: 'admin', company_id: OWN, company: { id: OWN } },
    });
    mocks.createAdminClient.mockReturnValue(db);
  });

  it('after a save, as the signed-in person and for their own company', async () => {
    mocks.saveWhatIf.mockResolvedValue(saved);
    mocks.rememberDecision.mockResolvedValue({ status: 'remembered', memoryId: 'm-1' });
    const res = await post();

    expect(res.status).toBe(200);
    expect(mocks.createAdminClient).toHaveBeenCalledWith({ userId: ME, context: {} });
    expect(mocks.rememberDecision).toHaveBeenCalledExactlyOnceWith(db, OWN, EVENT);
  });

  it('a memory that fails leaves the reply and its status as they were', async () => {
    mocks.saveWhatIf.mockResolvedValue(saved);
    mocks.rememberDecision.mockResolvedValue({ status: 'remembered', memoryId: 'm-1' });
    const ok = await post();
    const okBody = await ok.json();

    mocks.rememberDecision.mockResolvedValue({ status: 'failed' });
    const failed = await post();
    expect(failed.status).toBe(ok.status);
    expect(await failed.json()).toEqual(okBody);

    // Even one that throws, though `rememberDecision` never should.
    mocks.rememberDecision.mockRejectedValue(new Error('boom'));
    const thrown = await post().catch(() => null);
    expect(thrown?.status).toBe(ok.status);
    expect(await thrown?.json()).toEqual(okBody);
  });

  it('a refused or clashing save remembers nothing', async () => {
    mocks.saveWhatIf.mockResolvedValue({ status: 'refused', problems: ['Nothing changed.'] });
    expect((await post()).status).toBe(422);
    mocks.saveWhatIf.mockResolvedValue({ status: 'clash', message: 'Someone just saved a change.' });
    expect((await post()).status).toBe(409);
    expect(mocks.rememberDecision).not.toHaveBeenCalled();
  });
});
