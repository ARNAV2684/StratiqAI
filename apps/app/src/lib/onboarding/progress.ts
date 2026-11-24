import 'server-only';
import { redirect } from 'next/navigation';
import { roleAtLeast, type Row, type Update } from '@stratiq/db';
import { requireMember, type MemberSession } from '@/lib/auth/session';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export type ProgressRow = Row<'onboarding_progress'>;

/** Who may move onboarding forward: the company's owner and admins. Members and viewers watch. */
export const canEditOnboarding = (session: MemberSession) => roleAtLeast(session.membership.role, 'admin');

/**
 * The company's progress, read as the signed-in person (row-level security: members and staff only).
 * Every company gets its row when it is created (migration 20261124090000).
 */
export async function getProgress(companyId: string): Promise<ProgressRow> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('onboarding_progress')
    .select('*')
    .eq('company_id', companyId)
    .maybeSingle();
  if (error || !data)
    throw new Error(`onboarding: no progress row for this company (${error?.code ?? 'missing'})`);
  return data;
}

/** A member who may move onboarding forward, or back to onboarding's start with nothing changed. */
export async function requireOnboardingEditor(): Promise<MemberSession> {
  const session = await requireMember();
  if (!canEditOnboarding(session)) redirect('/onboarding');
  return session;
}

/**
 * Saves a change to the company's progress. Nobody may write progress from the browser (S4.1.1),
 * so the server writes it with its own key, after `requireOnboardingEditor`. The row trigger logs
 * every change in the audit log with this person as the actor.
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

/** Saves a change to the company itself (details, or finishing onboarding). */
export async function saveCompany(session: MemberSession, change: Update<'companies'>): Promise<void> {
  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const { error } = await admin.from('companies').update(change).eq('id', session.membership.company.id);
  if (error) throw new Error(`onboarding: company not saved (${error.code ?? 'error'})`);
}
