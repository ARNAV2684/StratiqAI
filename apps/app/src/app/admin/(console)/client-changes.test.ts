/** What staff may do to a client (24 Dec 2026): refresh their data, edit them, pause, close and reopen them. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const COMPANY = '0c000000-0000-4000-8000-000000000001';
const s = vi.hoisted(() => ({
  role: 'admin',
  company: null as null | Record<string, unknown>,
  members: 1,
  refresh: { status: 202, body: { started: true } } as { status: number; body: Record<string, unknown> },
  saveFails: false,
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
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => 'staff session' }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => 'server key' }));
vi.mock('@/lib/audit', () => ({
  logEvent: async (action: string, o: { companyId: string }) => void s.done.push([action, o.companyId]),
}));
vi.mock('@/lib/connections/refresh-now', () => ({
  refreshNow: async (_db: unknown, companyId: string, source: string) => {
    s.done.push(['refresh', companyId, source]);
    return s.refresh;
  },
}));
vi.mock('@stratiq/db', async (original) => ({
  ...(await original<object>()),
  getCompany: async () => s.company,
  listCompanyMembers: async () => Array.from({ length: s.members }, () => ({})),
  updateCompany: async (db: unknown, id: string, patch: unknown) => {
    if (s.saveFails) throw new Error('no');
    s.done.push([db, id, patch]);
  },
}));

const actions = await import('./actions');
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({ company_id: COMPANY, ...fields })) data.set(k, v);
  return data;
};
const refresh = (source = 'quickbooks') => actions.refreshClientAction({}, form({ source }));
const edit = (over = {}) =>
  actions.editClientAction({}, form({ name: ' Acme Ltd ', plan: 'standard', ...over }));
const setStatus = (to: string, over = {}) => actions.setClientStatusAction({}, form({ to, ...over }));

beforeEach(() => {
  s.role = 'admin';
  s.company = { id: COMPANY, status: 'active', onboarding_completed_at: '2026-12-01T00:00:00Z' };
  s.members = 1;
  s.refresh = { status: 202, body: { started: true } };
  s.saveFails = false;
  s.done = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('Refresh now, by staff', () => {
  it('starts the sync and writes down who asked', async () => {
    expect((await refresh()).notice).toMatch(/started/);
    expect(s.done).toEqual([
      ['refresh', COMPANY, 'quickbooks'],
      ['connections.refreshed_by_staff', COMPANY],
    ]);
  });

  it('passes on why it can’t start, and logs nothing', async () => {
    s.refresh = { status: 429, body: { started: false, message: 'Try again in 3 minutes.' } };
    expect((await refresh()).error).toBe('Try again in 3 minutes.');
    s.refresh = { status: 409, body: { started: false, message: 'Connect QuickBooks first.' } };
    expect((await refresh()).error).toMatch(/isn’t connected/);
    expect(s.done.flat()).not.toContain('connections.refreshed_by_staff');
  });

  it('refuses a closed client, an unknown source and sales staff', async () => {
    s.company = { ...s.company, status: 'closed' };
    expect((await refresh()).error).toMatch(/closed/);
    expect((await refresh('bank')).error).toBeTruthy();
    s.role = 'sales';
    await expect(refresh()).rejects.toThrow('denied');
    expect(s.done).toEqual([]);
  });
});

describe('editing a client', () => {
  it('saves the name and plan with the staff member’s own session', async () => {
    expect((await edit()).notice).toBe('Saved.');
    expect(s.done).toEqual([['staff session', COMPANY, { name: 'Acme Ltd', plan_code: 'standard' }]]);
  });

  it.each([{ name: ' ' }, { plan: 'gold' }, { company_id: 'x' }])('stops at %o', async (over) => {
    expect((await edit(over)).error).toBeTruthy();
    expect(s.done).toEqual([]);
  });

  it('is not for support staff, and says when it wasn’t saved', async () => {
    s.saveFails = true;
    expect((await edit()).error).toMatch(/couldn’t be saved/);
    s.role = 'support';
    await expect(edit()).rejects.toThrow('denied');
  });
});

describe('pausing, closing and reopening a client', () => {
  const saved = () => s.done.map((d) => (d as unknown[])[2]);

  it('pauses', async () => {
    expect((await setStatus('paused')).notice).toMatch(/Paused/);
    expect(saved()).toEqual([{ status: 'paused' }]);
  });

  it('closes only once the box is ticked', async () => {
    expect((await setStatus('closed')).error).toMatch(/tick/);
    expect(s.done).toEqual([]);
    await setStatus('closed', { sure: 'on' });
    expect(saved()).toEqual([{ status: 'closed' }]);
  });

  it.each([
    ['active', '2026-12-01T00:00:00Z', 1],
    ['onboarding', null, 1],
    ['invited', null, 0],
  ])('reopens to %s, where they were', async (status, done, members) => {
    s.company = { ...s.company, status: 'closed', onboarding_completed_at: done };
    s.members = members;
    await setStatus('open');
    expect(saved()).toEqual([{ status }]);
  });

  it('is not for support staff', async () => {
    s.role = 'support';
    await expect(setStatus('paused')).rejects.toThrow('denied');
  });
});
