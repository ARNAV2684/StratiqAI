import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  getProfile,
  getStaffRole,
  listMembershipsForUser,
  type MembershipWithCompany,
  type Row,
  type StaffRole,
} from '@stratiq/db';
import { createClient } from '@/lib/supabase/server';
import { isOnboardingComplete } from '@/lib/onboarding/complete';
import { APP_HOME } from '@/lib/auth/paths';
import { ACTIVE_COMPANY_COOKIE, pickMembership } from '@/lib/auth/active-company';
import { ACTIVE_COOKIE, sessionEnded } from '@/lib/auth/session-limits';
import { owedPath, readLogin } from '@/lib/auth/two-step';

export interface Session {
  user: { id: string; email: string };
  profile: Row<'profiles'> | null;
  /** Set when the person is active StratiqAI staff. */
  staffRole: StaffRole | null;
  memberships: MembershipWithCompany[];
  /**
   * The company the person is working in: the one chosen in the active-company cookie when they belong to
   * it, else their first (SEC2.B, ADR-0106). Never a company outside `memberships`.
   */
  membership: MembershipWithCompany | null;
  /** Two-step sign-in is on: this person typed a code from their phone to get here (SEC3.A). */
  twoStepOn: boolean;
}

/**
 * Who is asking, checked with Supabase Auth on the server (never trusted from a cookie alone).
 * Someone who has a phone set up and hasn't typed its code yet is not signed in: null, on every page and
 * route (SEC3.A). Nor is anyone in a company, or on our staff, who hasn't set one up while the switch is on
 * (SEC3.B, ADR-0115). Nor is anyone whose sign-in is over: an hour without activity, or 12 hours (SEC3.D). Cached for the length of one request, so layouts, pages and actions can all call it.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const login = await readLogin(supabase);
  if (!login || login.codeNeeded || login.setUpNeeded) return null;
  const jar = await cookies();
  const { data: token } = await supabase.auth.getClaims();
  if (sessionEnded(token?.claims, jar.get(ACTIVE_COOKIE)?.value, Date.now())) return null;
  const { user, twoStepOn } = login;
  const [profile, staffRole, all] = await Promise.all([
    getProfile(supabase, user.id),
    getStaffRole(supabase, user.id),
    listMembershipsForUser(supabase, user.id),
  ]);
  // A client our team closed can't be opened by its people until it is reopened (24 Dec 2026).
  const memberships = all.filter((m) => m.company.status !== 'closed');
  const chosen = jar.get(ACTIVE_COMPANY_COOKIE)?.value;
  return {
    user,
    profile,
    staffRole,
    memberships,
    membership: pickMembership(memberships, chosen),
    twoStepOn,
  };
});

/** Where a signed-in person belongs: staff in the admin console, clients in onboarding or the app. */
export function landingPathFor(session: Session, preferAdmin = false): string {
  if (session.staffRole && (preferAdmin || !session.membership)) return '/admin';
  if (!session.membership) return '/no-access';
  return isOnboardingComplete(session.membership.company) ? APP_HOME : '/onboarding';
}

/** Any signed-in person. Signed-out visitors go to sign-in; someone who owes a code or a set-up goes there. */
export async function requireUser(signInPath = '/sign-in'): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect(owedPath(await readLogin(await createClient()), signInPath) ?? signInPath);
  }
  return session;
}

export type MemberSession = Session & { membership: MembershipWithCompany };

/** A member of a client company. Staff with no membership are sent to the admin console. */
export async function requireMember(): Promise<MemberSession> {
  const session = await requireUser();
  if (!session.membership) redirect(session.staffRole ? '/admin' : '/no-access');
  return session as MemberSession;
}

/** A member whose company has finished onboarding. Everyone else is sent to onboarding. */
export async function requireOnboardedMember(): Promise<MemberSession> {
  const session = await requireMember();
  if (!isOnboardingComplete(session.membership.company)) redirect('/onboarding');
  return session;
}

export type StaffSession = Session & { staffRole: StaffRole };

/**
 * Active StratiqAI staff. With `roles`, one of those roles. Clients are bounced to their own app;
 * staff with the wrong role are bounced to the admin home with a notice.
 */
export async function requireStaff(roles?: readonly StaffRole[]): Promise<StaffSession> {
  const session = await requireUser('/admin/sign-in');
  if (!session.staffRole) redirect(landingPathFor(session));
  if (roles && !roles.includes(session.staffRole)) redirect('/admin?denied=1');
  return session as StaffSession;
}
