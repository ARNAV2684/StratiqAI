/**
 * Security sprint SEC4.B · Saving onboarding. Both saves check the person themselves, whoever calls them, and
 * a save of the company writes only the columns onboarding owns.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MemberSession } from '@/lib/auth/session';

const OWN = 'c0000000-0000-4000-8000-00000000000a';

const db = vi.hoisted(() => ({
  /** The company as the database holds it now (someone may have paused it since the page opened). */
  company: { status: 'onboarding' } as Record<string, unknown>,
  writes: [] as { table: string; change: Record<string, unknown> }[],
  error: null as null | { code: string },
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireMember: vi.fn() }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({}) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      update: (change: Record<string, unknown>) => {
        let statuses: string[] | null = null;
        const run = async () => {
          if (db.error) return { data: null, error: db.error };
          if (statuses && !statuses.includes(db.company.status as string)) return { data: [], error: null };
          db.writes.push({ table, change });
          if (table === 'companies') Object.assign(db.company, change);
          return { data: [{ id: OWN }], error: null };
        };
        const query = {
          eq: () => query,
          in: (_column: string, values: string[]) => ((statuses = values), query),
          select: () => query,
          then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => run().then(ok, bad),
        };
        return query;
      },
    }),
  }),
}));

const { finishCompanyOnboarding, saveCompanyDetails, saveProgress } = await import('./progress');

const as = (role: string) =>
  ({
    user: { id: 'u1', email: 'x@acme.test' },
    membership: { role, company_id: OWN, company: { id: OWN, status: 'onboarding' } },
  }) as unknown as MemberSession;
const DETAILS = {
  name: 'Acme',
  legal_name: null,
  website: null,
  stage: 'seed',
  team_size: 4,
  fiscal_year_start_month: 1,
  timezone: 'America/New_York',
};
const AT = '2026-12-24T10:00:00.000Z';

beforeEach(() => {
  db.company = { status: 'onboarding' };
  db.writes = [];
  db.error = null;
});

describe('who may save', () => {
  const saves = {
    progress: (role: string) => saveProgress(as(role), { welcome_seen_at: AT }),
    details: (role: string) => saveCompanyDetails(as(role), DETAILS),
    finish: (role: string) => finishCompanyOnboarding(as(role), AT),
  };
  it.each(['progress', 'details', 'finish'] as const)('%s: owner, admin and Advisor only', async (save) => {
    for (const role of ['viewer', 'member'])
      await expect(saves[save](role)).rejects.toThrow('company access refused: role');
    expect(db.writes).toEqual([]);
    for (const role of ['owner', 'admin', 'advisor']) await saves[save](role);
    expect(db.writes).toHaveLength(3);
  });
});

describe('the company’s details', () => {
  it('writes the form’s columns and nothing else it is handed', async () => {
    await saveCompanyDetails(as('owner'), { ...DETAILS, status: 'active', plan_code: 'scale' } as never);
    expect(db.writes).toEqual([{ table: 'companies', change: DETAILS }]);
  });

  it('says so when the database refuses', async () => {
    db.error = { code: '23514' };
    await expect(saveCompanyDetails(as('owner'), DETAILS)).rejects.toThrow('company not saved (23514)');
  });
});

describe('finishing onboarding', () => {
  it.each(['invited', 'onboarding'])('opens a company that is %s', async (status) => {
    db.company = { status };
    await finishCompanyOnboarding(as('owner'), AT);
    expect(db.company).toEqual({ status: 'active', onboarding_completed_at: AT });
  });

  it.each(['paused', 'closed'])('finishes, but leaves a %s company as it is', async (status) => {
    db.company = { status };
    await finishCompanyOnboarding(as('owner'), AT);
    expect(db.company).toEqual({ status, onboarding_completed_at: AT });
  });
});
