/** Security sprint SEC3.D · The proxy ends a sign-in that is over, on this browser only, and says why. */
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({ signedInAgo: 0 as number | null, signedOut: [] as unknown[] }));

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: {
      getClaims: async () => ({
        data:
          s.signedInAgo === null
            ? null
            : {
                claims: {
                  sub: 'u1',
                  amr: [
                    { method: 'password', timestamp: Math.floor(Date.now() / 1000) - s.signedInAgo * 60 },
                  ],
                },
              },
      }),
      signOut: async (options: unknown) => void s.signedOut.push(options),
    },
  }),
}));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'x');

const { proxy } = await import('./proxy');
const visit = async (path: string, activeAgo?: number) => {
  const headers: HeadersInit =
    activeAgo === undefined ? {} : { cookie: `sq_active=${Date.now() - activeAgo * 60_000}` };
  const answer = await proxy(new NextRequest(`https://app.test${path}`, { headers }));
  return answer.headers.get('location')?.replace('https://app.test', '') ?? 'through';
};

beforeEach(() => {
  s.signedInAgo = 0;
  s.signedOut = [];
});

describe('the proxy and how long a sign-in lasts', () => {
  it('lets an active person through, hours after they signed in', async () => {
    s.signedInAgo = 5 * 60;
    expect(await visit('/command', 10)).toBe('through');
    expect(s.signedOut).toEqual([]);
  });

  it('after an hour without activity: signs this browser out and keeps where they were going', async () => {
    s.signedInAgo = 5 * 60;
    expect(await visit('/revenue?view=mrr', 90)).toBe('/sign-in?next=%2Frevenue%3Fview%3Dmrr&ended=1');
    expect(s.signedOut).toEqual([{ scope: 'local' }]);
  });

  it('after 12 hours: the same, however active, and staff go to their own sign-in', async () => {
    s.signedInAgo = 12 * 60 + 1;
    expect(await visit('/admin/clients', 0)).toBe('/admin/sign-in?next=%2Fadmin%2Fclients&ended=1');
  });

  it('a public page or an API route goes on, signed out', async () => {
    s.signedInAgo = 90;
    expect(await visit('/sign-in')).toBe('through');
    expect(await visit('/api/drill')).toBe('through');
    expect(s.signedOut).toHaveLength(2);
  });

  it('someone who was never signed in is not told their sign-in ended', async () => {
    s.signedInAgo = null;
    expect(await visit('/command')).toBe('/sign-in?next=%2Fcommand');
    expect(s.signedOut).toEqual([]);
  });
});
