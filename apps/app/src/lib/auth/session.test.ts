/** Security sprint SEC3.A · A sign-in that still owes its code is not a session, anywhere. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  login: null as null | Record<string, unknown>,
  reads: 0,
  memberships: [] as unknown[],
  /** Minutes since the password was typed. */
  signedInAgo: 1,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: {
          claims: {
            amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) - state.signedInAgo * 60 }],
          },
        },
      }),
    },
  }),
}));
vi.mock('./two-step', async (original) => ({
  ...(await original<typeof import('./two-step')>()),
  readLogin: async () => state.login,
}));
vi.mock('@stratiq/db', async (original) => ({
  ...(await original<typeof import('@stratiq/db')>()),
  getProfile: async () => (state.reads++, null),
  getStaffRole: async () => (state.reads++, null),
  listMembershipsForUser: async () => (state.reads++, state.memberships),
}));

const { getSession, requireStaff, requireUser } = await import('./session');
const login = (codeNeeded: boolean, setUpNeeded = false) => ({
  user: { id: 'u1', email: 'olga@acme.test' },
  codeNeeded,
  setUpNeeded,
  twoStepOn: true,
  factorId: 'f1',
  unfinished: [],
});

beforeEach(() => {
  state.login = null;
  state.reads = 0;
  state.memberships = [];
  state.signedInAgo = 1;
});

describe('a sign-in that still owes its code', () => {
  it('is no session, and nothing about the person is read', async () => {
    state.login = login(true);
    expect(await getSession()).toBeNull();
    expect(state.reads).toBe(0);
  });

  it('is sent to type the code, not back to the password', async () => {
    state.login = login(true);
    await expect(requireUser()).rejects.toThrow('REDIRECT /sign-in/code');
    await expect(requireStaff()).rejects.toThrow('REDIRECT /sign-in/code?area=admin');
  });

  it('becomes a session once the code is in', async () => {
    state.login = login(false);
    expect(await getSession()).toMatchObject({ user: { id: 'u1' }, twoStepOn: true });
  });

  it('someone who must set up their phone first is no session either, and goes to set it up (SEC3.B)', async () => {
    state.login = login(false, true);
    expect(await getSession()).toBeNull();
    expect(state.reads).toBe(0);
    await expect(requireUser('/sign-in?next=/accept-invites')).rejects.toThrow(
      'REDIRECT /two-step?next=%2Faccept-invites',
    );
    await expect(requireStaff()).rejects.toThrow('REDIRECT /two-step?next=%2Fadmin');
  });

  it('someone signed out still goes to sign in', async () => {
    await expect(requireUser()).rejects.toThrow(/REDIRECT \/sign-in$/);
  });
});

describe('a client our team closed', () => {
  const member = (id: string, status: string) => ({ company_id: id, role: 'owner', company: { id, status } });

  it('can’t be opened by its people; their other companies still can', async () => {
    state.login = login(false);
    state.memberships = [member('shut', 'closed'), member('open', 'paused')];
    const session = await getSession();
    expect(session?.memberships.map((m) => m.company_id)).toEqual(['open']);
    expect(session?.membership?.company_id).toBe('open');
  });
});

describe('a sign-in that is over (SEC3.D)', () => {
  it('is not a session, and reads nothing', async () => {
    state.login = login(false);
    state.signedInAgo = 62;
    expect(await getSession()).toBeNull();
    expect(state.reads).toBe(0);
    await expect(requireUser()).rejects.toThrow(/REDIRECT \/sign-in$/);
  });
});
