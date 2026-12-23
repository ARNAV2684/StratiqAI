/** Security sprint SEC3.E · A failed sign-in leaves a trace: which login (hashed), why, and never the password. */
import { beforeEach, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({
  error: null as null | { code?: string },
  allowed: true,
  events: [] as { action: string; options: unknown }[],
}));

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/env', () => ({ env: () => ({ SUPABASE_SECRET_KEY: 'made-up-for-this-test' }) }));
vi.mock('@/lib/audit', () => ({
  logEvent: async (action: string, options: unknown) => void s.events.push({ action, options }),
}));
vi.mock('@/lib/invites/send', () => ({ sendInviteEmail: vi.fn() }));
vi.mock('@/lib/invites/welcome', () => ({ sendWelcomeEmail: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ limiter: () => ({ check: async () => ({ allowed: s.allowed }) }) }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({ ip: '127.0.0.1' }) }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { signInWithPassword: async () => ({ data: { user: null }, error: s.error }) },
  }),
}));
vi.mock('./landing', () => ({ landing: vi.fn() }));

const { signInAction } = await import('./actions');
const PASSWORD = 'not-the-right-one';
const signIn = (email = 'olga@acme.test', area = 'app') => {
  const data = new FormData();
  data.set('email', email);
  data.set('password', PASSWORD);
  data.set('area', area);
  return signInAction({}, data);
};
const hashOf = (i: number) =>
  (s.events[i]?.options as { details: { email_hash: string } }).details.email_hash;

beforeEach(() => {
  s.error = { code: 'invalid_credentials' };
  s.allowed = true;
  s.events = [];
});

it('five bad passwords are five entries', async () => {
  for (let i = 0; i < 5; i++) expect((await signIn()).error).toMatch(/don't match/);
  expect(s.events).toHaveLength(5);
  expect(s.events[0]).toEqual({
    action: 'auth.sign_in_failed',
    options: {
      details: {
        email_hash: expect.stringMatching(/^[0-9a-f]{32}$/),
        area: 'app',
        reason: 'invalid_credentials',
      },
    },
  });
});

it('never holds the password or the email', async () => {
  await signIn();
  const kept = JSON.stringify(s.events);
  expect(kept).not.toContain(PASSWORD);
  expect(kept).not.toMatch(/olga|acme/);
});

it('the same login gives the same mark, however it was typed, and another login a different one', async () => {
  await signIn('olga@acme.test');
  await signIn('  Olga@Acme.test ');
  await signIn('mia@acme.test');
  expect(hashOf(1)).toBe(hashOf(0));
  expect(hashOf(2)).not.toBe(hashOf(0));
});

it('says when it was the staff page, and when the service failed rather than the password', async () => {
  s.error = {};
  await signIn('sam@stratiq.test', 'admin');
  expect(s.events[0]?.options).toMatchObject({ details: { area: 'admin', reason: 'unknown' } });
});

it('writes nothing for a try the limiter stopped, so a flood can’t fill the log', async () => {
  s.allowed = false;
  expect((await signIn()).error).toMatch(/Too many/);
  expect(s.events).toEqual([]);
});
