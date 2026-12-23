/** Security sprint SEC3.D · Removing a CFO ends their open sign-ins, and only a real removal does. */
import { beforeEach, expect, it, vi } from 'vitest';

const PRIYA = '0a000000-0000-4000-8000-000000000003';
const s = vi.hoisted(() => ({ role: 'owner', removed: [] as { user_id: string }[], ended: [] as unknown[] }));

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logEvent: vi.fn() }));
vi.mock('@/lib/invites/send', () => ({ sendInviteEmail: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ limiter: vi.fn() }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/auth/session', () => ({
  requireOnboardedMember: async () => ({
    user: { id: 'olga' },
    membership: { company_id: 'acme', role: s.role },
  }),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const query = {
      delete: () => query,
      eq: () => query,
      select: async () => ({ data: s.removed, error: null }),
    };
    return { from: () => query };
  },
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: async (name: string, args: unknown) => (s.ended.push([name, args]), { data: 1, error: null }),
  }),
}));

const { removeAdvisorAction } = await import('./actions');
const remove = () => {
  const data = new FormData();
  data.set('user_id', PRIYA);
  return removeAdvisorAction(data);
};

beforeEach(() => {
  s.role = 'owner';
  s.removed = [{ user_id: PRIYA }];
  s.ended = [];
});

it('signs the removed CFO out everywhere', async () => {
  await remove();
  expect(s.ended).toEqual([['end_sign_ins', { p_user_id: PRIYA }]]);
});

it('signs nobody out when the database removed nobody, such as a person of another company', async () => {
  s.removed = [];
  await remove();
  expect(s.ended).toEqual([]);
});

it('does nothing for anyone but the owner', async () => {
  s.role = 'admin';
  await remove();
  expect(s.ended).toEqual([]);
});
