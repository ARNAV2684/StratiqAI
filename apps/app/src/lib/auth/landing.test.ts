/** Security sprint SEC3.B · After any sign-in, someone who has to set up their phone goes there first. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({ session: null as null | Record<string, unknown>, setUpNeeded: false }));

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: 'seen' }) }) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/lib/invites/waiting', () => ({ listWaitingInvites: async () => [] }));
vi.mock('./session', () => ({ getSession: async () => s.session, landingPathFor: () => '/command' }));
vi.mock('./two-step', async (original) => ({
  ...(await original<typeof import('./two-step')>()),
  readLogin: async () => ({ user: { id: 'u1', email: '' }, codeNeeded: false, setUpNeeded: s.setUpNeeded }),
}));

const { landing } = await import('./landing');

beforeEach(() => {
  s.session = null;
  s.setUpNeeded = false;
});

describe('landing', () => {
  it('sends them to set it up, remembering where they were going', async () => {
    s.setUpNeeded = true;
    expect(await landing(null, false)).toBe('/two-step');
    expect(await landing('/revenue', false)).toBe('/two-step?next=%2Frevenue');
    expect(await landing(null, true)).toBe('/two-step?next=%2Fadmin');
  });

  it('goes back to sign-in when there is no login at all', async () => {
    expect(await landing(null, false)).toBe('/sign-in');
  });
});
