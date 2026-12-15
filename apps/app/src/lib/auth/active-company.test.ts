import { describe, it, expect } from 'vitest';
import { ACTIVE_COMPANY_COOKIE, activeCompanyCookie, pickMembership, switchTarget } from './active-company';

const m = (company_id: string, role: 'owner' | 'admin' | 'member' | 'viewer' = 'member') =>
  ({ company_id, role, company: { id: company_id, name: company_id } }) as never;

const ACME = '0c000000-0000-4000-8000-00000000000a';
const GLOBEX = '0c000000-0000-4000-8000-00000000000b';
const INITECH = '0c000000-0000-4000-8000-00000000000c';

describe('the active company (security sprint SEC2.B)', () => {
  it('is the chosen company when the person belongs to it', () => {
    expect(pickMembership([m(ACME), m(GLOBEX)], GLOBEX)?.company_id).toBe(GLOBEX);
  });

  it('falls back to the first company when nothing is chosen', () => {
    expect(pickMembership([m(ACME), m(GLOBEX)], undefined)?.company_id).toBe(ACME);
  });

  it('never follows a cookie naming a company the person does not belong to', () => {
    expect(pickMembership([m(ACME), m(GLOBEX)], INITECH)?.company_id).toBe(ACME);
  });

  it('ignores a cookie that is not a company id at all', () => {
    expect(pickMembership([m(ACME)], "' or 1=1 --")?.company_id).toBe(ACME);
    expect(pickMembership([m(ACME)], '')?.company_id).toBe(ACME);
  });

  it('is nobody when the person has no company', () => {
    expect(pickMembership([], ACME)).toBeNull();
  });

  it("is kept in a cookie the browser's scripts cannot read", () => {
    const cookie = activeCompanyCookie(ACME, true);
    expect(cookie.name).toBe(ACTIVE_COMPANY_COOKIE);
    expect(cookie.value).toBe(ACME);
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.secure).toBe(true);
    expect(cookie.sameSite).toBe('lax');
    expect(cookie.path).toBe('/');
  });

  it('switches only to a company the person belongs to', () => {
    expect(switchTarget([m(ACME), m(GLOBEX)], GLOBEX)?.company_id).toBe(GLOBEX);
    expect(switchTarget([m(ACME), m(GLOBEX)], INITECH)).toBeNull();
    expect(switchTarget([m(ACME)], 'not-an-id')).toBeNull();
  });
});
