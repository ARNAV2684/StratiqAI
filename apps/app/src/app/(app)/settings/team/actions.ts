'use server';

import { revalidatePath } from 'next/cache';
import { roleAtLeast } from '@stratiq/db';
import { requireOnboardedMember } from '@/lib/auth/session';
import { emailField, text, type FormState } from '@/lib/form-state';
import { sendInviteEmail } from '@/lib/invites/send';
import { limiter } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

/** The team shows on Settings and on its own page. */
function refreshTeam() {
  revalidatePath('/settings');
  revalidatePath('/settings/team');
}

/**
 * Invite a teammate (S3.2.6). Owners and admins invite members and viewers to their own company.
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
  if (role !== 'member' && role !== 'viewer') return { error: 'Choose Member or Viewer.' };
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

  const sent = await sendInviteEmail(invite.id, session.user.id);
  if (!sent.ok) {
    await supabase
      .from('invites')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
      .eq('id', invite.id);
    refreshTeam();
    return { error: sent.message };
  }
  refreshTeam();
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
