import type { MembershipWithCompany } from '@stratiq/db';

/**
 * The active company (security sprint SEC2.B, ADR-0106). A person may belong to several companies; the
 * one they are working in is kept in an httpOnly cookie. The cookie is only a choice among the person's
 * own memberships: the server reads their live memberships (through row-level security) on every request
 * and ignores a cookie that names any other company. It can never grant access.
 */
export const ACTIVE_COMPANY_COOKIE = 'sq_company';

const COMPANY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The membership to work in: the chosen company when the person belongs to it, else their first. */
export function pickMembership(
  memberships: MembershipWithCompany[],
  chosen: string | undefined,
): MembershipWithCompany | null {
  if (chosen && COMPANY_ID.test(chosen)) {
    const match = memberships.find((m) => m.company_id === chosen);
    if (match) return match;
  }
  return memberships[0] ?? null;
}

/** A switch request: the membership to switch to, or null when the person doesn't belong to that company. */
export function switchTarget(
  memberships: MembershipWithCompany[],
  requested: string,
): MembershipWithCompany | null {
  if (!COMPANY_ID.test(requested)) return null;
  return memberships.find((m) => m.company_id === requested) ?? null;
}

/** The cookie that keeps the choice: httpOnly, same-site, for 30 days. */
export function activeCompanyCookie(companyId: string, secure: boolean) {
  return {
    name: ACTIVE_COMPANY_COOKIE,
    value: companyId,
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  };
}
