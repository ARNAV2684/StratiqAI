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
}

/**
 * Who is asking, checked with Supabase Auth on the server (never trusted from a cookie alone).
 * Cached for the length of one request, so layouts, pages and actions can all call it.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const user = { id: data.user.id, email: data.user.email ?? '' };
  const [profile, staffRole, memberships] = await Promise.all([
    getProfile(supabase, user.id),
    getStaffRole(supabase, user.id),
    listMembershipsForUser(supabase, user.id),
  ]);
  const chosen = (await cookies()).get(ACTIVE_COMPANY_COOKIE)?.value;
  return { user, profile, staffRole, memberships, membership: pickMembership(memberships, chosen) };
});

/** Where a signed-in person belongs: staff in the admin console, clients in onboarding or the app. */
export function landingPathFor(session: Session, preferAdmin = false): string {
  if (session.staffRole && (preferAdmin || !session.membership)) return '/admin';
  if (!session.membership) return '/no-access';
  return isOnboardingComplete(session.membership.company) ? APP_HOME : '/onboarding';
}

/** Any signed-in person. Signed-out visitors go to sign-in. */
export async function requireUser(signInPath = '/sign-in'): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(signInPath);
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
