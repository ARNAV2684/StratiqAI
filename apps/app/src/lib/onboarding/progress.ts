import 'server-only';
import { redirect } from 'next/navigation';
import { getOnboardingProgress, roleAtLeast, type Row, type Update } from '@stratiq/db';
import { companyAdminClient } from '@/lib/auth/company-access';
import { requireMember, type MemberSession } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import type { CompanyDetails } from './company-details';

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
 * the server writes it with its own key, after checking this person may. The row's audit trigger records
 * every change with this person as the actor.
 */
export async function saveProgress(
  session: MemberSession,
  change: Update<'onboarding_progress'>,
): Promise<void> {
  const companyId = session.membership.company_id;
  const admin = await companyAdminClient(session, companyId, 'admin');
  const { error } = await admin.from('onboarding_progress').update(change).eq('company_id', companyId);
  if (error) throw new Error(`onboarding: progress not saved (${error.code ?? 'error'})`);
}

const notSaved = (error: { code?: string }) =>
  new Error(`onboarding: company not saved (${error.code ?? 'error'})`);

/** Saves the company details form: those columns only, whatever else it is handed. */
export async function saveCompanyDetails(session: MemberSession, details: CompanyDetails): Promise<void> {
  const companyId = session.membership.company_id;
  const admin = await companyAdminClient(session, companyId, 'admin');
  const { name, legal_name, website, stage, team_size, fiscal_year_start_month, timezone } = details;
  const { error } = await admin
    .from('companies')
    .update({ name, legal_name, website, stage, team_size, fiscal_year_start_month, timezone })
    .eq('id', companyId);
  if (error) throw notSaved(error);
}

/**
 * Onboarding is finished, and the company opens. One our team paused or closed stays that way: the database
 * is asked to open it only from `invited` or `onboarding`, so a page opened before the pause changes nothing.
 */
export async function finishCompanyOnboarding(session: MemberSession, at: string): Promise<void> {
  const companyId = session.membership.company_id;
  const admin = await companyAdminClient(session, companyId, 'admin');
  const opened = await admin
    .from('companies')
    .update({ onboarding_completed_at: at, status: 'active' })
    .eq('id', companyId)
    .in('status', ['invited', 'onboarding'])
    .select('id');
  if (opened.error) throw notSaved(opened.error);
  if (opened.data.length > 0) return;
  const { error } = await admin.from('companies').update({ onboarding_completed_at: at }).eq('id', companyId);
  if (error) throw notSaved(error);
}
