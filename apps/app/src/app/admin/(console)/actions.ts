'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  getCompany,
  getInvite,
  insertLead,
  isLeadStage,
  isLeadStatus,
  isPlanCode,
  listCompanyMembers,
  updateCompany,
  updateLead,
  type CompanyStatus,
} from '@stratiq/db';
import { SOURCE_NAMES, SOURCES } from '@/lib/admin/client-health';
import { logEvent } from '@/lib/audit';
import { requireStaff } from '@/lib/auth/session';
import { refreshNow } from '@/lib/connections/refresh-now';
import { emailField, text, uuidField, type FormState } from '@/lib/form-state';
import { acceptInvitesUrl, sendInviteEmail } from '@/lib/invites/send';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

/**
 * Admin console actions (S3.4). Every one starts by checking the caller's staff role from their
 * session. Plain row changes then run with the staff member's own session, so row-level security
 * checks again and the audit trigger records them by name. Steps that need the server's own key
 * (sending an invite, the one-transaction conversion, break-glass) run only after that check.
 */
const SALES = ['admin', 'sales'] as const;
const SUPPORT = ['admin', 'support'] as const;

// ----- Leads (S3.4.2) --------------------------------------------------------------------------

export async function updateLeadAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireStaff(SALES);
  const leadId = uuidField(formData, 'lead_id');
  if (!leadId) return { error: 'That lead no longer exists.' };
  const status = text(formData, 'status', 20);
  const notes = typeof formData.get('notes') === 'string' ? (formData.get('notes') as string) : '';
  if (!isLeadStatus(status)) return { error: 'Choose a status.' };
  if (notes.length > 10_000) return { error: 'Keep the notes under 10,000 characters.' };
  try {
    await updateLead(await createClient(), leadId, { status, notes: notes.trim() });
  } catch {
    return { error: "The lead couldn't be saved. Reload the page and try again." };
  }
  revalidatePath(`/admin/leads/${leadId}`);
  revalidatePath('/admin/leads');
  return { notice: 'Saved.' };
}

// ----- Convert to client (S3.4.3) --------------------------------------------------------------

/** Makes the company and the owner's invite, sends the email and opens the client. Returns only a refusal. */
async function convertAndOpen(
  admin: ReturnType<typeof createAdminClient>,
  staffId: string,
  leadId: string,
  plan: string,
): Promise<string> {
  const { data, error } = await admin.rpc('convert_lead_to_client', {
    p_staff_user_id: staffId,
    p_lead_id: leadId,
    p_plan: plan,
  });
  const created = data?.[0];
  if (error || !created) {
    if (error?.code === 'SQ001') return 'This lead has already been converted.';
    if (error?.code === 'SQ002')
      return 'This email already has a StratiqAI login with a company or on the team. A login belongs to one company in V1, so no client was created.';
    console.error(`admin: convert_lead_to_client failed (${error?.code ?? 'no row'})`);
    return "The client couldn't be created. Nothing was created. Try again.";
  }

  const sent = await sendInviteEmail(created.invite_id, staffId);
  revalidatePath('/admin', 'layout');
  redirect(`/admin/clients/${created.company_id}?${sent.ok ? 'invited=1' : 'invite_failed=1'}`);
}

export async function convertLeadAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SALES);
  const leadId = uuidField(formData, 'lead_id');
  if (!leadId) return { error: 'That lead no longer exists.' };
  const plan = text(formData, 'plan', 20);
  if (!isPlanCode(plan)) return { error: 'Choose the plan for this client.' };

  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  return { error: await convertAndOpen(admin, session.user.id, leadId, plan) };
}

/**
 * "Add client" (Arnav, 24 Dec 2026: "Build the button"): someone our team invites without the website's form.
 * They are kept as a lead and converted at once, so there is one way a client is made.
 */
export async function addClientAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SALES);
  const company = text(formData, 'company', 160);
  const name = text(formData, 'name', 120);
  const email = emailField(formData);
  const stage = text(formData, 'stage', 20);
  const plan = text(formData, 'plan', 20);
  const fieldErrors: Record<string, string> = {};
  if (!company) fieldErrors.company = 'Enter the company name.';
  if (name.length < 2) fieldErrors.name = "Enter the person's name.";
  if (!email) fieldErrors.email = 'Enter a valid email address.';
  if (!isLeadStage(stage)) fieldErrors.stage = 'Choose the stage.';
  if (!isPlanCode(plan)) fieldErrors.plan = 'Choose the plan.';
  if (!email || !isLeadStage(stage) || Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const failed = { error: "The client couldn't be added. Nothing was created. Try again." };
  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const known = await admin.from('leads').select('id').eq('work_email', email).limit(1).maybeSingle();
  if (known.error) return failed;
  if (known.data)
    return { fieldErrors: { email: 'This person is already in Leads. Open them there instead.' } };

  let leadId: string;
  try {
    ({ id: leadId } = await insertLead(admin, {
      name,
      work_email: email,
      company,
      stage,
      heard_from: 'Added by our team',
    }));
  } catch {
    return failed;
  }
  const error = await convertAndOpen(admin, session.user.id, leadId, plan);

  // Refused: take the lead back out, so the same person can be added again. One that did become a
  // client (the database's answer was lost on the way) is never touched.
  const removed = await admin
    .from('leads')
    .delete()
    .eq('id', leadId)
    .is('converted_company_id', null)
    .select('id');
  if (removed.data?.length) return { error };
  revalidatePath('/admin', 'layout');
  return { error: 'We lost the connection part-way. Look in Clients and Leads before you try again.' };
}

// ----- Client health (24 Dec 2026) --------------------------------------------------------------

/** "Refresh now" for a client. It counts towards the client's own limit, and the audit log keeps who asked. */
export async function refreshClientAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SUPPORT);
  const companyId = uuidField(formData, 'company_id');
  const source = SOURCES.find((s) => s === formData.get('source'));
  const company = companyId ? await getCompany(await createClient(), companyId) : null;
  if (!companyId || !company || !source) return { error: 'That client no longer exists.' };
  if (company.status === 'closed') return { error: 'This client is closed. Reopen it first.' };

  const name = SOURCE_NAMES[source];
  let result: Awaited<ReturnType<typeof refreshNow>>;
  try {
    const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
    result = await refreshNow(admin, companyId, source);
  } catch (error) {
    console.error(`admin: refresh not started (${error instanceof Error ? error.name : 'error'})`);
    return { error: "The refresh didn't start. Try again in a moment." };
  }
  if (result.status === 409) return { error: `${name} isn’t connected for this client.` };
  if (!result.body.started) return { error: result.body.message };
  await logEvent('connections.refreshed_by_staff', {
    actorId: session.user.id,
    companyId,
    table: 'connections',
    details: { source },
  });
  revalidatePath('/admin', 'layout');
  return { notice: `${name} refresh started. Reload this page in a minute or two to see how it went.` };
}

/** A client's name and plan. Saved with the staff member's own session, so the audit log names them. */
export async function editClientAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireStaff(SALES);
  const companyId = uuidField(formData, 'company_id');
  if (!companyId) return { error: 'That client no longer exists.' };
  const name = text(formData, 'name', 160);
  const plan = text(formData, 'plan', 20);
  if (!name) return { error: 'Enter the company name.' };
  if (!isPlanCode(plan)) return { error: 'Choose the plan.' };
  return saveClient(companyId, { name, plan_code: plan }, 'Saved.');
}

/** Pause, close or reopen a client. Nothing is deleted, and each can be undone. */
export async function setClientStatusAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireStaff(SALES);
  const companyId = uuidField(formData, 'company_id');
  const supabase = await createClient();
  const company = companyId ? await getCompany(supabase, companyId) : null;
  if (!companyId || !company) return { error: 'That client no longer exists.' };

  const to = text(formData, 'to', 10);
  if (to === 'paused') return saveClient(companyId, { status: 'paused' }, 'Paused.');
  if (to === 'closed') {
    if (!formData.get('sure')) return { error: 'First tick the box, then close the client.' };
    return saveClient(companyId, { status: 'closed' }, 'Closed.');
  }
  if (to !== 'open') return { error: 'Choose what to do.' };
  // Back to where they were.
  let status: CompanyStatus = 'active';
  if (!company.onboarding_completed_at)
    status = (await listCompanyMembers(supabase, companyId)).length > 0 ? 'onboarding' : 'invited';
  return saveClient(companyId, { status }, 'Reopened.');
}

async function saveClient(
  companyId: string,
  patch: Parameters<typeof updateCompany>[2],
  notice: string,
): Promise<FormState> {
  try {
    await updateCompany(await createClient(), companyId, patch);
  } catch {
    return { error: 'The client couldn’t be saved. Reload the page and try again.' };
  }
  revalidatePath('/admin', 'layout');
  return { notice };
}

// ----- Invites (S3.4.5) ------------------------------------------------------------------------

export async function resendInviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SALES);
  const inviteId = uuidField(formData, 'invite_id');
  if (!inviteId) return { error: 'That invite no longer exists.' };
  const sent = await sendInviteEmail(inviteId, session.user.id);
  revalidatePath('/admin', 'layout');
  if (!sent.ok) return { error: sent.message };
  return {
    notice:
      sent.kind === 'invite'
        ? 'Invite sent again. The link works for 24 hours.'
        : sent.kind === 'added'
          ? 'This person already has a login, so they were sent a "sign in and accept" email.'
          : sent.kind === 'share-link'
            ? `This person already has a login, but the email couldn't be sent. Send them this link: ${acceptInvitesUrl()}`
            : 'This person had already opened an earlier link, so they were sent a "choose a password" link instead.',
  };
}

export async function cancelInviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SALES);
  const inviteId = uuidField(formData, 'invite_id');
  if (!inviteId) return { error: 'That invite no longer exists.' };
  const supabase = await createClient();
  const invite = await getInvite(supabase, inviteId);
  if (!invite) return { error: 'That invite no longer exists.' };
  if (invite.status !== 'pending') return { error: 'That invite is no longer open.' };

  // Only an open invite can be cancelled (row-level security says the same). Check a row changed.
  const { data: cancelled, error } = await supabase
    .from('invites')
    .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
    .eq('id', inviteId)
    .eq('status', 'pending')
    .select('id');
  if (error || !cancelled?.length)
    return { error: "The invite couldn't be cancelled. Reload the page and try again." };

  // The link in the email must stop working too. If the invited login never joined any company,
  // is not staff, and no other open invite still needs it, remove it; the email link then leads
  // nowhere.
  if (invite.invited_user_id) {
    const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
    const openInvites = () =>
      admin
        .from('invites')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
        .neq('id', inviteId);
    const [{ count: memberships }, { count: staffRows }, { count: sameLogin }, { count: sameEmail }] =
      await Promise.all([
        admin
          .from('memberships')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', invite.invited_user_id),
        admin
          .from('staff')
          .select('user_id', { count: 'exact', head: true })
          .eq('user_id', invite.invited_user_id),
        openInvites().eq('invited_user_id', invite.invited_user_id),
        openInvites().eq('email', invite.email),
      ]);
    const unused = [memberships, staffRows, sameLogin, sameEmail].every((n) => n === 0);
    if (unused) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(invite.invited_user_id);
      if (deleteError) console.error(`admin: invited login not removed (${deleteError.code ?? 'error'})`);
    }
  }
  revalidatePath('/admin', 'layout');
  return { notice: 'Invite cancelled. The link in the email no longer works.' };
}

// ----- Break-glass access (S3.4.6) -------------------------------------------------------------

export async function openBreakGlassAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SUPPORT);
  const companyId = uuidField(formData, 'company_id');
  if (!companyId) return { error: 'That client no longer exists.' };
  const reason = text(formData, 'reason', 500);
  const minutes = Number(text(formData, 'minutes', 4)) || 60;
  if (reason.length < 10)
    return { error: 'Write the reason: at least 10 characters. It is kept in the audit log.' };

  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const { error } = await admin.rpc('open_break_glass', {
    p_staff_user_id: session.user.id,
    p_company_id: companyId,
    p_reason: reason,
    p_minutes: minutes,
  });
  if (error) {
    console.error(`admin: open_break_glass failed (${error.code ?? 'error'})`);
    return { error: "Access couldn't be opened. Your role may not allow it." };
  }
  revalidatePath(`/admin/clients/${companyId}`);
  return {
    notice: `Access opened for ${Math.min(Math.max(minutes, 5), 240)} minutes. It is in the audit log.`,
  };
}

export async function closeBreakGlassAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SUPPORT);
  const accessId = uuidField(formData, 'access_id');
  const companyId = uuidField(formData, 'company_id');
  if (!accessId || !companyId) return { error: 'That access no longer exists.' };
  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const { error } = await admin.rpc('close_break_glass', {
    p_staff_user_id: session.user.id,
    p_id: accessId,
  });
  if (error) {
    console.error(`admin: close_break_glass failed (${error.code ?? 'error'})`);
    return { error: "Access couldn't be closed. It may have ended already, or your role may not allow it." };
  }
  revalidatePath(`/admin/clients/${companyId}`);
  return { notice: 'Access closed. It is in the audit log.' };
}

// ----- A lost phone (security sprint SEC3.C) ----------------------------------------------------

/**
 * Takes two-step sign-in off one client person's login. The audit entry is written first: a reset that can't
 * be written down doesn't happen. Then every sign-in they have ends (Supabase leaves them open, and the lost
 * phone may hold one), and last the phone comes off, so a try that fails half way can be made again.
 */
export async function resetTwoStepAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff(SUPPORT);
  const companyId = uuidField(formData, 'company_id');
  if (!companyId) return { error: 'That client no longer exists.' };
  const userId = uuidField(formData, 'user_id');
  if (!userId) return { error: 'Choose a person.' };
  const reason = text(formData, 'reason', 500);
  if (reason.length < 10)
    return { error: 'Write the reason: at least 10 characters. It is kept in the audit log.' };
  if (!formData.get('checked')) return { error: 'First check who is asking, then tick the box.' };

  const admin = createAdminClient({ userId: session.user.id, context: await requestContext() });
  const [member, staff, phones] = await Promise.all([
    admin
      .from('memberships')
      .select('user_id')
      .eq('company_id', companyId)
      .eq('user_id', userId)
      .maybeSingle(),
    admin.from('staff').select('user_id').eq('user_id', userId).maybeSingle(),
    admin.auth.admin.mfa.listFactors({ userId }),
  ]);
  const unread = member.error ?? staff.error ?? phones.error;
  if (unread || !phones.data) {
    console.error(`admin: two-step reset not checked (${unread?.code ?? 'error'})`);
    return { error: 'That couldn’t be checked. Nothing was changed. Try again.' };
  }
  if (!member.data) return { error: 'That person is not in this company.' };
  if (staff.data)
    return {
      error: 'This person is on the StratiqAI team. A developer resets their phone (see the runbook).',
    };
  const { factors } = phones.data;
  if (!factors.some((f) => f.status === 'verified')) return { error: 'This person has no phone set up.' };

  const { error: unwritten } = await admin.rpc('audit_event', {
    p_action: 'auth.two_step_reset',
    p_table_name: 'profiles',
    p_row_id: userId,
    p_company_id: companyId,
    p_details: { reason },
  });
  if (unwritten) {
    console.error(`admin: two-step reset not logged (${unwritten.code ?? 'error'})`);
    return { error: 'The audit log couldn’t be written. Nothing was changed. Try again.' };
  }
  const steps = [
    () => admin.rpc('end_sign_ins', { p_user_id: userId }),
    ...factors.map(
      ({ id }) =>
        () =>
          admin.auth.admin.mfa.deleteFactor({ id, userId }),
    ),
  ];
  for (const step of steps) {
    const { error } = await step();
    if (error) {
      console.error(`admin: two-step not reset (${error.code ?? 'error'})`);
      await logEvent('auth.two_step_reset_failed', {
        actorId: session.user.id,
        table: 'profiles',
        rowId: userId,
        companyId,
      });
      return { error: 'Two-step sign-in couldn’t be reset. Try again.' };
    }
  }
  return {
    notice:
      'Two-step sign-in is off for this person, and they are signed out everywhere. Ask them to sign in and set up their new phone now. It is in the audit log.',
  };
}
