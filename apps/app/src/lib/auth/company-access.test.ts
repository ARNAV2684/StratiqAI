/**
 * Security sprint SEC4.B · The one check before the server acts for a signed-in person with its own key:
 * they are in this company, and their role there is high enough. No check passed, no key.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMPANY_ROLES, type CompanyRole } from '@stratiq/db';

const createAdminClient = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient }));
vi.mock('@/lib/request-context', () => ({ requestContext: async () => ({ ip: '127.0.0.1' }) }));

const { assertCompanyAccess, companyAdminClient, CompanyAccessError } = await import('./company-access');

const ME = 'a0000000-0000-4000-8000-000000000001';
const OWN = 'c0000000-0000-4000-8000-00000000000a';
const OTHER = 'c0000000-0000-4000-8000-00000000000b';
const as = (role: string, companyId = OWN) => ({
  user: { id: ME },
  membership: { company_id: companyId, role },
});

/** Who passes at each level: owner > advisor (CFO) = admin > member > viewer. */
const PASSES: Record<CompanyRole, CompanyRole[]> = {
  viewer: ['owner', 'advisor', 'admin', 'member', 'viewer'],
  member: ['owner', 'advisor', 'admin', 'member'],
  admin: ['owner', 'advisor', 'admin'],
  advisor: ['owner', 'advisor', 'admin'],
  owner: ['owner'],
};

beforeEach(() => {
  createAdminClient.mockReset().mockReturnValue('the server key');
});

describe('assertCompanyAccess', () => {
  const cases = COMPANY_ROLES.flatMap((atLeast) =>
    COMPANY_ROLES.map((role) => ({ role, atLeast, passes: PASSES[atLeast].includes(role) })),
  );
  it.each(cases)('a $role where $atLeast is needed: allowed = $passes', ({ role, atLeast, passes }) => {
    const check = () => assertCompanyAccess(as(role), OWN, atLeast);
    if (passes) expect(check).not.toThrow();
    else expect(check).toThrow(CompanyAccessError);
  });

  it.each([
    ['someone signed out', null],
    ['someone in no company (removed, or our own staff)', { user: { id: ME }, membership: null }],
    ['the owner of another company', as('owner', OTHER)],
    ['a role we don’t know', as('superuser')],
  ])('refuses %s, even where a viewer would do', (_who, session) => {
    expect(() => assertCompanyAccess(session, OWN, 'viewer')).toThrow(CompanyAccessError);
  });

  it('refuses when no company is named', () => {
    expect(() => assertCompanyAccess(as('owner', ''), '', 'viewer')).toThrow(CompanyAccessError);
  });

  it('says nothing about the person or the company in the error', () => {
    expect(() => assertCompanyAccess(as('viewer'), OWN, 'admin')).toThrow(/^company access refused: role$/);
    expect(() => assertCompanyAccess(as('owner', OTHER), OWN, 'admin')).toThrow(
      /^company access refused: company$/,
    );
  });
});

describe('companyAdminClient', () => {
  it('hands over the key acting for the person, once they pass', async () => {
    expect(await companyAdminClient(as('admin'), OWN, 'admin')).toBe('the server key');
    expect(createAdminClient).toHaveBeenCalledExactlyOnceWith({
      userId: ME,
      context: { ip: '127.0.0.1' },
    });
  });

  it('makes no client at all for someone who doesn’t', async () => {
    await expect(companyAdminClient(as('member'), OWN, 'admin')).rejects.toThrow(CompanyAccessError);
    await expect(companyAdminClient(as('owner', OTHER), OWN, 'viewer')).rejects.toThrow(CompanyAccessError);
    await expect(companyAdminClient(null, OWN, 'viewer')).rejects.toThrow(CompanyAccessError);
    expect(createAdminClient).not.toHaveBeenCalled();
  });
});
