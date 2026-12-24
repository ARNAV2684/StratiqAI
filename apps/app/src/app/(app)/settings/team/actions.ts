'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { roleAtLeast } from '@stratiq/db';
import { logEvent } from '@/lib/audit';
import { APP_HOME } from '@/lib/auth/paths';
import { requireOnboardedMember } from '@/lib/auth/session';
import { emailField, text, type FormState } from '@/lib/form-state';
import { sendInviteEmail } from '@/lib/invites/send';
import { limiter } from '@/lib/rate-limit';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

/** The team shows on Settings and on its own page. */
function refreshTeam() {
  revalidatePath('/settings');
  revalidatePath('/settings/team');
}

/**
 * Invite a teammate (S3.2.6). Owners and admins invite members and viewers to their own company. Only the
 * owner invites an Advisor (CFO): the owner's invite is the approval (security sprint SEC2.E, ADR-0107).
 * The invite row is written with the caller's own session, so row-level security makes the same
 * check again in the database. Only then does the server send the email.
 */
export async function inviteTeammateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOnboardedMember();
  const { company_id: companyId, role: myRole } = session.membership;
  if (!roleAtLeast(myRole, 'admin')) return { error: 'Only an owner or admin can invite teammates.' };

  const email = emailField(formData);
  const role = text(formData, 'role', 20);
  if (!email) return { error: "Enter your teammate's work email." };
  const isOwner = myRole === 'owner';
  if (role === 'advisor' && !isOwner) return { error: 'Only the owner can invite an Advisor (CFO).' };
  if (role !== 'member' && role !== 'viewer' && role !== 'advisor')
    return { error: isOwner ? 'Choose Member, Viewer or Advisor (CFO).' : 'Choose Member or Viewer.' };
  if (email === session.user.email.toLowerCase()) return { error: "That's your own email." };
  if (!(await limiter('invite-resend').check(`team:${session.user.id}`)).allowed)
    return { error: 'Too many invites in a short time. Wait a few minutes and try again.' };

  const supabase = await createClient();
  const { data: invite, error } = await supabase
    .from('invites')
    // invited_by is set by the database from the session (ST3); a caller can't choose it.
    .insert({ email, company_id: companyId, role })
    .select('id')
    .single();
  if (error || !invite) {
    if (error?.code === '23505') return { error: 'That person already has an open invite.' };
    return { error: "The invite couldn't be created. Try again." };
  }

  const sent = await sendInviteEmail(invite.id, { by: 'team', session });
  if (!sent.ok) {
    await supabase
      .from('invites')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
      .eq('id', invite.id);
    refreshTeam();
    return { error: sent.message };
  }
  refreshTeam();
  if (sent.kind === 'share-link')
    return {
      notice: `${email} is invited, but the email couldn't be sent. Copy the link under Open invites and send it to them.`,
    };
  if (sent.kind === 'added')
    return { notice: `Invite sent to ${email}. They sign in with their usual login to accept.` };
  return { notice: `Invite sent to ${email}. The link works for 24 hours.` };
}

/** Cancel an open invite to the caller's own company. */
export async function cancelTeamInviteAction(formData: FormData): Promise<void> {
  const session = await requireOnboardedMember();
  if (!roleAtLeast(session.membership.role, 'admin')) return;
  const supabase = await createClient();
  await supabase
    .from('invites')
    .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
    .eq('id', text(formData, 'invite_id', 40))
    .eq('company_id', session.membership.company_id)
    .eq('status', 'pending');
  refreshTeam();
}

/**
 * The owner ends the company's link to its Advisor (CFO) (SEC2.E). Row-level security lets only the owner
 * delete an advisor's membership; the audit trigger logs it. The advisor loses access on their next request, and their
 * open sign-ins end (SEC3.D).
 */
export async function removeAdvisorAction(formData: FormData): Promise<void> {
  const session = await requireOnboardedMember();
  if (session.membership.role !== 'owner') return;
  const supabase = await createClient();
  const { data: removed } = await supabase
    .from('memberships')
    .delete()
    .eq('company_id', session.membership.company_id)
    .eq('user_id', text(formData, 'user_id', 40))
    .eq('role', 'advisor')
    .select('user_id');
  // Only for someone the database really removed: the id comes from the form.
  for (const { user_id } of removed ?? []) {
    const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
    const { error } = await admin.rpc('end_sign_ins', { p_user_id: user_id });
    if (error) console.error(`team: a removed advisor's sign-ins not ended (${error.code ?? 'error'})`);
  }
  refreshTeam();
}

/** The Advisor (CFO) ends their own link to this company (SEC2.E). They land in their next company, if any. */
export async function leaveCompanyAction(): Promise<void> {
  const session = await requireOnboardedMember();
  if (session.membership.role !== 'advisor') return;
  const supabase = await createClient();
  const { error } = await supabase
    .from('memberships')
    .delete()
    .eq('company_id', session.membership.company_id)
    .eq('user_id', session.user.id)
    .eq('role', 'advisor');
  if (error) return;
  await logEvent('session.left_company', {
    actorId: session.user.id,
    companyId: session.membership.company_id,
  });
  redirect(APP_HOME);
}
