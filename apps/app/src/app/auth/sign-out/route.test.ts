/** Security sprint SEC3.D · Pressing Sign out ends every device; a page left alone ends only its own browser. */
import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({ scopes: [] as unknown[], events: [] as unknown[] }));
vi.mock('@/lib/audit', () => ({
  logEvent: async (action: string, options: unknown) => void s.events.push([action, options]),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1' } } }),
      signOut: async (options: unknown) => void s.scopes.push(options),
    },
  }),
}));

const { POST } = await import('./route');
const post = async (fields?: Record<string, string>) => {
  const body = fields && new URLSearchParams(fields);
  const answer = await POST(new NextRequest('https://app.test/auth/sign-out', { method: 'POST', body }));
  return answer.headers.get('location')?.replace('https://app.test', '');
};

beforeEach(() => {
  s.scopes = [];
  s.events = [];
});

it('the button signs out everywhere', async () => {
  expect(await post({ to: 'admin' })).toBe('/admin/sign-in');
  expect(await post()).toBe('/sign-in');
  expect(s.scopes).toEqual([{ scope: 'global' }, { scope: 'global' }]);
});

it('a page left alone signs out its own browser, and comes back to where it was', async () => {
  expect(await post({ to: 'app', ended: '1', next: '/revenue' })).toBe('/sign-in?ended=1&next=%2Frevenue');
  expect(s.scopes).toEqual([{ scope: 'local' }]);
  expect(s.events).toEqual([['auth.signed_out', { actorId: 'u1', details: { idle: true } }]]);
});

it('never comes back to another site', async () => {
  expect(await post({ ended: '1', next: 'https://evil.test' })).toBe('/sign-in?ended=1');
});
