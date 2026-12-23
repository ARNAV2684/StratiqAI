/** Security sprint SEC3.C · Staff taking a lost phone off a client's login: who may, for whom, and what is kept. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const PERSON = '0a000000-0000-4000-8000-000000000001';
const COMPANY = '0c000000-0000-4000-8000-000000000001';

const s = vi.hoisted(() => ({
  role: 'support',
  member: true,
  staff: false,
  readError: null as null | { code: string },
  factors: [] as { id: string; status: string }[],
  auditError: null as null | { code: string },
  endError: null as null | { code: string },
  deleteError: null as null | { code: string },
  /** Everything that changed something, in order. */
  done: [] as unknown[],
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock('@/lib/auth/session', () => ({
  requireStaff: async (roles?: readonly string[]) => {
    if (roles && !roles.includes(s.role)) throw new Error('REDIRECT /admin?denied=1');
    return { user: { id: 'staff-1' }, staffRole: s.role };
  },
}));
vi.mock('@/lib/invites/send', () => ({ sendInviteEmail: vi.fn(), acceptInvitesUrl: vi.fn() }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logEvent: async (action: string) => void s.done.push(action) }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: (actor: { userId: string }) => ({
    from: (table: string) => {
      const found = table === 'memberships' ? s.member : s.staff;
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: found ? { user_id: PERSON } : null, error: s.readError }),
      };
      return query;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      const error = name === 'audit_event' ? s.auditError : s.endError;
      if (!error) s.done.push([name, actor.userId, args]);
      return { data: 1, error };
    },
    auth: {
      admin: {
        mfa: {
          listFactors: async () => ({ data: { factors: s.factors }, error: null }),
          deleteFactor: async ({ id, userId }: { id: string; userId: string }) => {
            if (!s.deleteError) s.done.push(`delete ${id} of ${userId}`);
            return { data: null, error: s.deleteError };
          },
        },
      },
    },
  }),
}));

const { resetTwoStepAction } = await import('./actions');

const reset = (over: Record<string, string> = {}) => {
  const data = new FormData();
  const fields = {
    company_id: COMPANY,
    user_id: PERSON,
    reason: 'Lost phone, called back on the number we hold',
    checked: 'on',
    ...over,
  };
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return resetTwoStepAction({}, data);
};

beforeEach(() => {
  s.role = 'support';
  s.member = true;
  s.staff = false;
  s.readError = null;
  s.factors = [{ id: 'f1', status: 'verified' }];
  s.auditError = null;
  s.endError = null;
  s.deleteError = null;
  s.done = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('resetting two-step sign-in for a lost phone', () => {
  it('writes who, whom and why to the audit log first, then ends every sign-in and takes the phone off', async () => {
    expect((await reset()).notice).toMatch(/is off/);
    expect(s.done).toEqual([
      [
        'audit_event',
        'staff-1',
        {
          p_action: 'auth.two_step_reset',
          p_table_name: 'profiles',
          p_row_id: PERSON,
          p_company_id: COMPANY,
          p_details: { reason: 'Lost phone, called back on the number we hold' },
        },
      ],
      ['end_sign_ins', 'staff-1', { p_user_id: PERSON }],
      `delete f1 of ${PERSON}`,
    ]);
  });

  it('keeps the phone on when the old sign-ins can’t be ended, so it can be tried again', async () => {
    s.endError = { code: '08006' };
    expect((await reset()).error).toMatch(/couldn’t be reset/);
    expect(s.done).toEqual([expect.arrayContaining(['audit_event']), 'auth.two_step_reset_failed']);
  });

  it('takes a half-finished set-up off too', async () => {
    s.factors.push({ id: 'f2', status: 'unverified' });
    await reset();
    expect(s.done.slice(2)).toEqual([`delete f1 of ${PERSON}`, `delete f2 of ${PERSON}`]);
  });

  it('is not for sales staff', async () => {
    s.role = 'sales';
    await expect(reset()).rejects.toThrow('REDIRECT /admin?denied=1');
    expect(s.done).toEqual([]);
  });

  it.each([
    ['a reason that says nothing', { reason: 'lost' }, /reason/],
    ['no check of who is asking', { checked: '' }, /who is asking/],
    ['no person', { user_id: 'someone' }, /Choose/],
  ])('stops at %s', async (_name, over, message) => {
    expect((await reset(over)).error).toMatch(message);
    expect(s.done).toEqual([]);
  });

  it('only reaches people of the company on the page', async () => {
    s.member = false;
    expect((await reset()).error).toMatch(/not in this company/);
    expect(s.done).toEqual([]);
  });

  it('never touches a StratiqAI team member’s phone', async () => {
    s.staff = true;
    expect((await reset()).error).toMatch(/StratiqAI team/);
    expect(s.done).toEqual([]);
  });

  it('stops when the checks can’t be read', async () => {
    s.readError = { code: '57014' };
    expect((await reset()).error).toMatch(/Nothing was changed/);
    expect(s.done).toEqual([]);
  });

  it('says so when there is no phone to take off', async () => {
    s.factors = [];
    expect((await reset()).error).toMatch(/no phone set up/);
    expect(s.done).toEqual([]);
  });

  it('does not reset what it can’t write down', async () => {
    s.auditError = { code: '08006' };
    expect((await reset()).error).toMatch(/Nothing was changed/);
    expect(s.done).toEqual([]);
  });

  it('a reset that fails is reported and logged as failed', async () => {
    s.deleteError = { code: 'unexpected_failure' };
    expect((await reset()).error).toMatch(/couldn’t be reset/);
    expect(s.done.at(-1)).toBe('auth.two_step_reset_failed');
  });
});
