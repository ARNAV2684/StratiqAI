/**
 * Security sprint SEC4.B · "Ask for a new link" is limited per network address and per email address, so asking
 * from many places can't fill one person's inbox. The answer never says whether the address has an invite.
 */
import { beforeEach, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({ ip: '', invite: null as null | { id: string }, sent: [] as unknown[][] }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/env', () => ({ env: () => ({}) }));
vi.mock('@/lib/audit', () => ({ logEvent: vi.fn() }));
vi.mock('@/lib/invites/send', () => ({
  sendInviteEmail: async (...args: unknown[]) => (s.sent.push(args), { ok: true, kind: 'invite' }),
}));
vi.mock('@/lib/invites/welcome', () => ({ sendWelcomeEmail: vi.fn() }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({ ip: s.ip }) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    const query = {
      select: () => query,
      eq: () => query,
      gt: () => query,
      order: () => query,
      limit: () => query,
      maybeSingle: async () => ({ data: s.invite, error: null }),
    };
    return { from: () => query };
  },
}));
vi.mock('./landing', () => ({ landing: vi.fn() }));

const { requestNewInviteLinkAction } = await import('./actions');
const ask = (email: string, ip: string) => {
  s.ip = ip;
  const data = new FormData();
  data.set('email', email);
  return requestNewInviteLinkAction({}, data);
};

beforeEach(() => {
  (globalThis as { __sqLimiters?: unknown }).__sqLimiters = undefined;
  s.invite = { id: 'i1' };
  s.sent = [];
});

it('sends the person their own invite again', async () => {
  expect((await ask('Ada@Example.com', '1.1.1.1')).notice).toMatch(/If that address has an open invite/);
  expect(s.sent).toEqual([['i1', { by: 'invitee', email: 'ada@example.com' }]]);
});

it('stops after three an hour for one address, wherever they come from', async () => {
  for (let i = 1; i <= 3; i++) expect((await ask('ada@example.com', `1.1.1.${i}`)).notice).toBeTruthy();
  expect((await ask(' ADA@example.com', '1.1.1.4')).error).toMatch(/Too many/);
  expect(s.sent).toHaveLength(3);
  // Someone else is not held up by it.
  expect((await ask('mia@example.com', '1.1.1.5')).notice).toBeTruthy();
});

it('answers the same for an address with no invite', async () => {
  const known = [];
  for (let i = 0; i < 4; i++) known.push(await ask('ada@example.com', `2.2.2.${i}`));
  s.invite = null;
  const unknown = [];
  for (let i = 0; i < 4; i++) unknown.push(await ask('nobody@example.com', `3.3.3.${i}`));
  expect(unknown).toEqual(known);
});
