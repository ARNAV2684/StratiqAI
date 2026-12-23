/**
 * Security sprint SEC2.E · Who joins a company without being asked. Signing in never joins anyone: open
 * invites wait on `/accept-invites` for the person's own click. Only a new login, with no company yet,
 * joins by choosing a password from its invite.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  memberships: 1,
  waiting: [] as { id: string; role: string; company: { id: string; name: string } | null }[],
  staff: false,
  codeNeeded: false,
  events: [] as string[],
  rpc: vi.fn(async (..._args: unknown[]) => ({ data: 1, error: null })),
  updateUser: vi.fn(async () => ({ error: null })),
}));

vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: 'seen' }) }) }));
vi.mock('@/env', () => ({ env: () => ({ APP_URL: 'https://app.example' }) }));
vi.mock('@/lib/intro', () => ({ INTRO_COOKIE: 'intro', INTRO_PATH: '/welcome', INTRO_SEEN: 'seen' }));
vi.mock('@/lib/audit', () => ({ logEvent: async (action: string) => void state.events.push(action) }));
vi.mock('@/lib/invites/send', () => ({ sendInviteEmail: vi.fn() }));
vi.mock('@/lib/invites/welcome', () => ({ sendWelcomeEmail: async () => {} }));
vi.mock('@/lib/invites/waiting', () => ({ listWaitingInvites: async () => state.waiting }));
vi.mock('@/lib/rate-limit', () => ({ limiter: () => ({ check: async () => ({ allowed: true }) }) }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({ ip: '127.0.0.1' }) }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: state.rpc,
    from: () => ({ select: () => ({ eq: async () => ({ count: state.memberships, error: null }) }) }),
  }),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      signInWithPassword: async () => ({ data: { user: { id: 'u1' } }, error: null }),
      updateUser: state.updateUser,
      verifyOtp: async () => ({ data: { user: { id: 'u1' } }, error: null }),
    },
  }),
}));
vi.mock('./two-step', async (original) => ({
  ...(await original<typeof import('./two-step')>()),
  readLogin: async () => ({ user: { id: 'u1', email: 'priya@cfo.test' }, codeNeeded: state.codeNeeded }),
}));
vi.mock('./session', () => ({
  getSession: async () => ({
    user: { id: 'u1', email: 'priya@cfo.test' },
    staffRole: state.staff ? 'admin' : null,
    membership: state.memberships > 0 ? {} : null,
  }),
  landingPathFor: () => (state.staff ? '/admin' : state.memberships > 0 ? '/command' : '/no-access'),
}));

const { confirmLinkAction, resetPasswordAction, setPasswordAction, signInAction } = await import('./actions');

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
const signIn = (next = '') =>
  signInAction({}, form({ email: 'priya@cfo.test', password: 'long-pass-1', next }));
const choose = () => form({ password: 'long-pass-2026', confirm: 'long-pass-2026' });
const globex = { id: 'i1', role: 'advisor', company: { id: 'c2', name: 'Globex' } };

beforeEach(() => {
  state.memberships = 1;
  state.waiting = [];
  state.staff = false;
  state.codeNeeded = false;
  state.events = [];
  state.rpc.mockClear();
  state.updateUser.mockClear();
});

describe('someone with a phone set up (SEC3.A)', () => {
  beforeEach(() => {
    state.codeNeeded = true;
  });

  it('is asked for the code after the password, and isn’t logged as signed in yet', async () => {
    await expect(signIn('/revenue')).rejects.toThrow('REDIRECT /sign-in/code?next=%2Frevenue');
    expect(state.events).toEqual(['auth.password_accepted']);
  });

  it('is asked for the code before a reset link can change the password', async () => {
    await expect(confirmLinkAction(form({ type: 'recovery', token_hash: 'x' }))).rejects.toThrow(
      'REDIRECT /sign-in/code?next=%2Freset-password',
    );
    await expect(resetPasswordAction({}, choose())).rejects.toThrow('REDIRECT /sign-in/code');
    expect(state.updateUser).not.toHaveBeenCalled();
  });
});

describe('open invites and signing in (SEC2.E)', () => {
  it('signing in joins nothing: the waiting invite is shown instead', async () => {
    state.waiting = [globex];
    await expect(signIn()).rejects.toThrow('REDIRECT /accept-invites');
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it('someone whose login has no company yet is asked too', async () => {
    state.memberships = 0;
    state.waiting = [globex];
    await expect(signIn()).rejects.toThrow('REDIRECT /accept-invites');
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it('with nothing waiting, signing in goes where it always did', async () => {
    await expect(signIn('/revenue')).rejects.toThrow('REDIRECT /revenue');
    await expect(signIn()).rejects.toThrow('REDIRECT /command');
  });

  it('staff go to the admin console, never to an invite', async () => {
    state.staff = true;
    state.waiting = [globex];
    await expect(signIn()).rejects.toThrow('REDIRECT /admin');
  });

  it('a new login joins by choosing its password', async () => {
    state.memberships = 0;
    await expect(setPasswordAction({}, choose())).rejects.toThrow('REDIRECT');
    expect(state.rpc).toHaveBeenCalledWith('accept_invites_for', { p_user_id: 'u1' });
  });

  it('someone already in a company joins nothing by resetting a password', async () => {
    state.waiting = [globex];
    await expect(resetPasswordAction({}, choose())).rejects.toThrow('REDIRECT /accept-invites');
    expect(state.rpc).not.toHaveBeenCalled();
  });
});
