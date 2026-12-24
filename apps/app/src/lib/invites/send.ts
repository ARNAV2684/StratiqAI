import 'server-only';
import { COMPANY_ROLE_LABELS, isCompanyRole, type StaffRole } from '@stratiq/db';
import { renderEmail } from '@stratiq/email';
import { env } from '@/env';
import { assertCompanyAccess, CompanyAccessError, type CompanyCaller } from '@/lib/auth/company-access';
import { ACCEPT_INVITES } from '@/lib/auth/paths';
import { emailSender } from '@/lib/email';
import { createAdminClient } from '@/lib/supabase/admin';
import { requestContext } from '@/lib/request-context';

export const INVITE_VALID_DAYS = 7;

/** The page where someone who already has a login accepts an invite. The same for everyone: no token. */
export const acceptInvitesUrl = () => `${env().APP_URL.replace(/\/$/, '')}${ACCEPT_INVITES}`;

export type SendInviteResult =
  /** `share-link`: no email went out; the invite is open, for its sender to share the accept page's link. */
  | { ok: true; kind: 'invite' | 'reset-link' | 'added' | 'share-link' }
  | { ok: false; reason: 'not-found' | 'not-open' | 'already-registered' | 'email-failed'; message: string };

/** Who is sending it. A session comes from `getSession()`, never from the request. */
export type InviteSender =
  /** A client's own team, for their own company. */
  | { by: 'team'; session: CompanyCaller }
  /** Our staff, for any client. */
  | { by: 'staff'; session: { user: { id: string }; staffRole: StaffRole | null } }
  /** The invited person, asking for their own link again. Signed out, so only their address is known. */
  | { by: 'invitee'; email: string };

/** Our staff who may invite clients; the admin console's own rule. */
const STAFF_WHO_INVITE: readonly StaffRole[] = ['admin', 'sales'];

function maySend(sender: InviteSender, invite: { email: string; role: string; company_id: string }): boolean {
  if (sender.by === 'invitee') return sender.email === invite.email;
  if (sender.by === 'staff')
    return sender.session.staffRole !== null && STAFF_WHO_INVITE.includes(sender.session.staffRole);
  try {
    // Only the owner brings in an Advisor (CFO) (ADR-0107); an admin may invite the rest of the team.
    assertCompanyAccess(sender.session, invite.company_id, invite.role === 'advisor' ? 'owner' : 'admin');
    return true;
  } catch (error) {
    if (error instanceof CompanyAccessError) return false;
    throw error;
  }
}

/**
 * Sends (or re-sends) the email for an invite row (S3.2.2).
 *
 * The server asks Supabase Auth to invite the address: Supabase creates the login and emails a
 * one-time link to `/auth/confirm`, which leads to "set your password". Staff never see or set a
 * client's password (L5). The invite row then records who it went to, when, and how many times.
 *
 * It checks for itself that this sender may send this invite (SEC4.B); anyone else is told it doesn't exist.
 * The invitee's own request re-sends the link without moving the invite's end date.
 */
export async function sendInviteEmail(inviteId: string, sender: InviteSender): Promise<SendInviteResult> {
  const actorId = sender.by === 'invitee' ? undefined : sender.session.user.id;
  const e = env();
  const admin = createAdminClient({ userId: actorId, context: await requestContext() });

  const { data: invite, error: readError } = await admin
    .from('invites')
    .select('id, email, role, status, send_count, company_id, company:companies(name)')
    .eq('id', inviteId)
    .maybeSingle();
  if (readError || !invite || !maySend(sender, invite))
    return { ok: false, reason: 'not-found', message: 'That invite no longer exists.' };
  if (invite.status !== 'pending' && invite.status !== 'expired')
    return { ok: false, reason: 'not-open', message: 'That invite is no longer open.' };

  let kind: 'invite' | 'reset-link' | 'added' | 'share-link' = 'invite';
  let invitedUserId: string | null = null;
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(invite.email, {
    redirectTo: `${e.APP_URL}/set-password`,
    data: { company_name: invite.company?.name ?? '' },
  });

  if (inviteError) {
    if (inviteError.code !== 'email_exists') {
      console.error(`invite: Supabase Auth refused the invite (${inviteError.code ?? inviteError.status})`);
      return {
        ok: false,
        reason: 'email-failed',
        message: "The invite email couldn't be sent. Try again in a minute.",
      };
    }
    // The address already has a login. If that login belongs to no company yet (they opened an
    // earlier link and never finished), a reset link gets them back to choosing a password.
    const { data: profile } = await admin
      .from('profiles')
      .select('id')
      .eq('email', invite.email)
      .maybeSingle();
    const { count } = profile
      ? await admin.from('memberships').select('id', { count: 'exact', head: true }).eq('user_id', profile.id)
      : { count: null };
    if (!profile)
      return {
        ok: false,
        reason: 'already-registered',
        message: "This address has a StratiqAI login we can't invite. Ask our team for help.",
      };
    if ((count ?? 0) > 0) {
      // SEC2.E (ADR-0106): a login already in another company (a CFO with several clients). They get a plain
      // "sign in and accept" email; joining happens only when they sign in (`accept_invites_for`).
      const email = await renderEmail('added-to-company', {
        companyName: invite.company?.name ?? '',
        roleLabel: isCompanyRole(invite.role) ? COMPANY_ROLE_LABELS[invite.role] : invite.role,
        acceptUrl: acceptInvitesUrl(),
      });
      const sent = await emailSender().send({ to: invite.email, ...email, tag: 'added-to-company' });
      // The link holds no token and works only for this address, signed in. So when no email went out (it was
      // refused, or there is no email service and it only went to the log), the invite stays open and its
      // sender shares the link (Arnav, 23 Dec 2026: "Show a link to share").
      kind = sent.ok && sent.adapter !== 'log' ? 'added' : 'share-link';
      invitedUserId = profile.id;
    } else {
      const { error: resetError } = await admin.auth.resetPasswordForEmail(invite.email, {
        redirectTo: `${e.APP_URL}/reset-password`,
      });
      if (resetError)
        return {
          ok: false,
          reason: 'email-failed',
          message: "The email couldn't be sent. Try again in a minute.",
        };
      kind = 'reset-link';
      invitedUserId = profile.id;
    }
  } else {
    invitedUserId = invited.user?.id ?? null;
  }

  const expires = new Date(Date.now() + INVITE_VALID_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { error: updateError } = await admin
    .from('invites')
    .update({
      status: 'pending',
      invited_user_id: invitedUserId,
      ...(kind === 'share-link'
        ? {}
        : { sent_at: new Date().toISOString(), send_count: invite.send_count + 1 }),
      ...(sender.by === 'invitee' ? {} : { expires_at: expires }),
    })
    .eq('id', invite.id);
  if (updateError)
    console.error(`invite: sent, but the invite row could not be updated (${updateError.code})`);
  return { ok: true, kind };
}
