/** "Add client" on the Leads page: a client our team types in, without the website's form. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({
  role: 'sales',
  /** A lead already kept under this email. */
  existing: null as null | { id: string },
  readError: null as null | { code: string },
  insertError: null as null | { code: string },
  convertError: null as null | { code: string },
  /** What removing the new lead answers: its row, or none when it had become a client after all. */
  removed: [{ id: 'lead-1' }] as { id: string }[],
  emailSent: true,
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
vi.mock('@/lib/invites/send', () => ({
  acceptInvitesUrl: vi.fn(),
  sendInviteEmail: async (invite: string, sender: { by: string; session: { user: { id: string } } }) => {
    s.done.push(['email', invite, sender.by, sender.session.user.id]);
    return s.emailSent ? { ok: true, kind: 'invite' } : { ok: false, message: 'no' };
  },
}));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logEvent: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: (actor: { userId: string }) => ({
    from: (table: string) => ({
      select: () => {
        const query = {
          eq: () => query,
          limit: () => query,
          maybeSingle: async () => ({ data: s.existing, error: s.readError }),
        };
        return query;
      },
      insert: (row: unknown) => ({
        select: () => ({
          single: async () => {
            if (!s.insertError) s.done.push(['insert', table, actor.userId, row]);
            return { data: s.insertError ? null : { id: 'lead-1' }, error: s.insertError };
          },
        }),
      }),
      delete: () => {
        const query = {
          eq: () => query,
          is: () => query,
          select: async () => {
            s.done.push(['delete', table]);
            return { data: s.removed, error: null };
          },
        };
        return query;
      },
    }),
    rpc: async (name: string, args: unknown) => {
      if (!s.convertError) s.done.push([name, args]);
      return s.convertError
        ? { data: null, error: s.convertError }
        : { data: [{ company_id: 'co-1', invite_id: 'inv-1' }], error: null };
    },
  }),
}));

const { addClientAction } = await import('./actions');

const add = (over: Record<string, string> = {}) => {
  const data = new FormData();
  const fields = {
    company: '  Acme Inc ',
    name: ' Ada Example ',
    email: 'Ada@Example.com',
    stage: 'seed',
    plan: 'design-partner',
    ...over,
  };
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return addClientAction({}, data);
};
const LEAD = {
  name: 'Ada Example',
  work_email: 'ada@example.com',
  company: 'Acme Inc',
  stage: 'seed',
  heard_from: 'Added by our team',
};

beforeEach(() => {
  s.role = 'sales';
  s.existing = null;
  s.readError = null;
  s.insertError = null;
  s.convertError = null;
  s.removed = [{ id: 'lead-1' }];
  s.emailSent = true;
  s.done = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('adding a client by hand', () => {
  it('keeps the person as a lead, makes the company, sends the owner’s invite and opens the client', async () => {
    await expect(add()).rejects.toThrow('REDIRECT /admin/clients/co-1?invited=1');
    expect(s.done).toEqual([
      ['insert', 'leads', 'staff-1', LEAD],
      [
        'convert_lead_to_client',
        { p_staff_user_id: 'staff-1', p_lead_id: 'lead-1', p_plan: 'design-partner' },
      ],
      ['email', 'inv-1', 'staff', 'staff-1'],
    ]);
  });

  it('opens the client with a warning when only the email failed', async () => {
    s.emailSent = false;
    await expect(add()).rejects.toThrow('REDIRECT /admin/clients/co-1?invite_failed=1');
  });

  it('is not for support staff', async () => {
    s.role = 'support';
    await expect(add()).rejects.toThrow('REDIRECT /admin?denied=1');
    expect(s.done).toEqual([]);
  });

  it.each([
    ['company', ''],
    ['name', 'A'],
    ['email', 'ada at example'],
    ['stage', ''],
    ['plan', 'gold'],
  ])('asks again for a bad %s, under its box', async (field, value) => {
    expect(Object.keys((await add({ [field]: value })).fieldErrors ?? {})).toEqual([field]);
    expect(s.done).toEqual([]);
  });

  it('points to the lead when the email is already in Leads, instead of making a second company', async () => {
    s.existing = { id: 'lead-0' };
    expect((await add()).fieldErrors?.email).toMatch(/already in Leads/);
    expect(s.done).toEqual([]);
  });

  it('leaves no lead behind when the email already belongs to a company', async () => {
    s.convertError = { code: 'SQ002' };
    expect((await add()).error).toMatch(/already has a StratiqAI login/);
    expect(s.done).toEqual([
      ['insert', 'leads', 'staff-1', LEAD],
      ['delete', 'leads'],
    ]);
  });

  it('says to look in Clients when the answer was lost but the client may exist', async () => {
    s.convertError = { code: '08006' };
    s.removed = [];
    expect((await add()).error).toMatch(/Look in Clients/);
  });

  it.each(['readError', 'insertError'] as const)('stops at a %s with nothing created', async (which) => {
    s[which] = { code: '57014' };
    expect((await add()).error).toMatch(/Nothing was created/);
    expect(s.done).toEqual([]);
  });
});
