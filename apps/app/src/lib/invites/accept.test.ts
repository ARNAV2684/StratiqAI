/** Security sprint SEC2.E · After accepting, the person works in the company they just joined. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  waiting: [] as { id: string; role: string; company: { id: string; name: string } | null }[],
  error: null as { code: string } | null,
  set: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock('next/headers', () => ({ cookies: async () => ({ set: state.set }) }));
vi.mock('@/env', () => ({ env: () => ({ APP_URL: 'https://app.example' }) }));
vi.mock('@/lib/audit', () => ({ logEvent: async () => {} }));
vi.mock('@/lib/auth/session', () => ({
  requireUser: async () => ({ user: { id: 'u1', email: 'priya@cfo.test' } }),
}));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: async () => ({ data: state.waiting.length, error: state.error }) }),
}));
vi.mock('./waiting', () => ({ listWaitingInvites: async () => state.waiting }));

const { acceptInvitesAction } = await import('./accept');
const GLOBEX = 'c0000000-0000-4000-8000-00000000000b';

beforeEach(() => {
  state.waiting = [{ id: 'i1', role: 'advisor', company: { id: GLOBEX, name: 'Globex' } }];
  state.error = null;
  state.set.mockClear();
});

describe('accepting invites (SEC2.E)', () => {
  it('opens the company just joined, not the one before', async () => {
    await expect(acceptInvitesAction()).rejects.toThrow('REDIRECT /command');
    expect(state.set).toHaveBeenCalledWith(expect.objectContaining({ name: 'sq_company', value: GLOBEX }));
  });

  it('a failure joins nothing, changes no company and says so', async () => {
    state.error = { code: 'XX000' };
    await expect(acceptInvitesAction()).rejects.toThrow('REDIRECT /accept-invites?failed=1');
    expect(state.set).not.toHaveBeenCalled();
  });

  it('with nothing waiting any more, the active company stays as it was', async () => {
    state.waiting = [];
    await expect(acceptInvitesAction()).rejects.toThrow('REDIRECT /command');
    expect(state.set).not.toHaveBeenCalled();
  });
});
