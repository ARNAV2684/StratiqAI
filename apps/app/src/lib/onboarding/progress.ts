import 'server-only';
import { redirect } from 'next/navigation';
import { getOnboardingProgress, roleAtLeast, type Row, type Update } from '@stratiq/db';
import { requireMember, type MemberSession } from '@/lib/auth/session';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export type ProgressRow = Row<'onboarding_progress'>;

/** Who may move onboarding forward: the owner, an advisor (their CFO) and admins. Others watch. */
export const canEditOnboarding = (session: MemberSession) => roleAtLeast(session.membership.role, 'admin');

/**
 * The company's progress, read as the signed-in person (row-level security: members and staff only).
 * Every company gets its row when it is created, so a missing one is a fault, not a new company.
 */
export async function getProgress(companyId: string): Promise<ProgressRow> {
  const row = await getOnboardingProgress(await createClient(), companyId);
  if (!row) throw new Error('onboarding: this company has no progress row');
  return row;
}

/** A member who may move onboarding forward; anyone else goes back to its start with nothing changed. */
export async function requireOnboardingEditor(): Promise<MemberSession> {
  const session = await requireMember();
  if (!canEditOnboarding(session)) redirect('/onboarding');
  return session;
}

/**
 * Saves a change to the company's progress. Nobody may write progress from the browser (S4.1.1), so
 * the server writes it with its own key, after the caller's role is checked. The row's audit trigger
 * records every change with this person as the actor.
 */
export async function saveProgress(
  session: MemberSession,
  change: Update<'onboarding_progress'>,
): Promise<void> {
  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const { error } = await admin
    .from('onboarding_progress')
    .update(change)
    .eq('company_id', session.membership.company.id);
  if (error) throw new Error(`onboarding: progress not saved (${error.code ?? 'error'})`);
}

/** Saves a change to the company itself (its details, or finishing onboarding). */
export async function saveCompany(session: MemberSession, change: Update<'companies'>): Promise<void> {
  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const { error } = await admin.from('companies').update(change).eq('id', session.membership.company.id);
  if (error) throw new Error(`onboarding: company not saved (${error.code ?? 'error'})`);
}
