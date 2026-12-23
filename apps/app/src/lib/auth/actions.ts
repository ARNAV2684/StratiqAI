'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { EmailOtpType } from '@supabase/supabase-js';
import { env } from '@/env';
import { INTRO_COOKIE, INTRO_PATH, INTRO_SEEN } from '@/lib/intro';
import { logEvent } from '@/lib/audit';
import { emailField, text, type FormState } from '@/lib/form-state';
import { sendInviteEmail } from '@/lib/invites/send';
import { listWaitingInvites } from '@/lib/invites/waiting';
import { sendWelcomeEmail } from '@/lib/invites/welcome';
import { limiter } from '@/lib/rate-limit';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { passwordProblems } from './password';
import { ACCEPT_INVITES, APP_HOME, safeNext } from './paths';
import { getSession, landingPathFor } from './session';

const TOO_MANY = 'Too many attempts. Wait a few minutes and try again.';

/**
 * A new login joins the company that invited it by choosing its password: that is its yes. A login already
 * in a company joins nothing here; its invites wait on `/accept-invites` for a click (SEC2.E), and signing
 * in never joins anyone. The database function is callable by the server's own key only, so it runs after
 * the session has been verified.
 */
async function joinFirstCompany(userId: string): Promise<void> {
  const admin = createAdminClient({ userId, context: await requestContext() });
  const { count, error: countError } = await admin
    .from('memberships')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  // When the count can't be read, join nothing: the invite still waits on the accept page.
  if (countError || (count ?? 0) > 0) return;
  const { error } = await admin.rpc('accept_invites_for', { p_user_id: userId });
  if (error) console.error(`auth: accept_invites_for failed (${error.code ?? 'error'})`);
}

/** After any successful sign-in: where does this person belong? */
async function landing(next: string | null, preferAdmin: boolean): Promise<string> {
  const session = await getSession();
  if (!session) return '/sign-in';
  // An invite is waiting: the person says yes or no to it first (SEC2.E). Staff belong to no company.
  if (!session.staffRole && (await listWaitingInvites(session.user)).length > 0) return ACCEPT_INVITES;
  const home = landingPathFor(session, preferAdmin);
  // "next" is honoured only when the person would be allowed to land in that part of the app.
  if (next && home === '/admin' && next.startsWith('/admin')) return next;
  if (next && home === APP_HOME && !next.startsWith('/admin')) return next;
  // Nova's intro (Wake and Boot) once, after the first sign-in on this browser (S2.2.5).
  if (home === APP_HOME && (await cookies()).get(INTRO_COOKIE)?.value !== INTRO_SEEN) return INTRO_PATH;
  return home;
}

// ----- Sign in (S3.2.4) ----------------------------------------------------------------------

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = emailField(formData);
  const password = typeof formData.get('password') === 'string' ? (formData.get('password') as string) : '';
  const next = safeNext(text(formData, 'next'));
  const preferAdmin = text(formData, 'area') === 'admin';
  if (!email || !password) return { error: 'Enter your email and your password.' };

  const { ip } = await requestContext();
  if (!(await limiter('sign-in').check(`${ip}:${email}`)).allowed) return { error: TOO_MANY };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // One message for a wrong email and a wrong password, so the form never confirms who has a login.
    return { error: "That email and password don't match. Check them and try again." };
  }
  await logEvent('auth.signed_in', { actorId: data.user.id });
  redirect(await landing(next, preferAdmin));
}

// ----- Forgot password (S3.2.4) --------------------------------------------------------------

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = emailField(formData);
  if (!email) return { error: 'Enter the email address you sign in with.' };
  const { ip } = await requestContext();
  if (!(await limiter('password-reset').check(ip)).allowed) return { error: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${env().APP_URL}/reset-password`,
  });
  if (error) console.error(`auth: reset email not sent (${error.code ?? error.status ?? 'error'})`);
  await logEvent('auth.password_reset_requested');
  // The same answer whether or not the address has a login.
  return {
    notice: 'If that address has a StratiqAI login, a reset link is on its way. It works for 24 hours.',
  };
}

// ----- Opening a link from an email ----------------------------------------------------------

const LINK_TYPES: Record<string, { type: EmailOtpType; next: string; onFail: string }> = {
  invite: { type: 'invite', next: '/set-password', onFail: '/set-password?link=expired' },
  recovery: { type: 'recovery', next: '/reset-password', onFail: '/forgot-password?link=expired' },
};

/**
 * Exchanges the one-time token from an invite or reset email for a session. It runs when the
 * person presses "Continue" on `/auth/confirm`, not when the link is merely opened, so an email
 * scanner that follows links can't use the token up.
 */
export async function confirmLinkAction(formData: FormData): Promise<void> {
  const link = LINK_TYPES[text(formData, 'type', 20)];
  const tokenHash = text(formData, 'token_hash', 200);
  if (!link || !tokenHash) redirect('/sign-in');

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: link.type, token_hash: tokenHash });
  if (error || !data.user) redirect(link.onFail);
  await logEvent(`auth.${link.type}_link_opened`, { actorId: data.user.id });
  redirect(link.next);
}

// ----- Set password, from an invite (S3.2.3) --------------------------------------------------

async function choosePassword(
  formData: FormData,
  event: string,
): Promise<FormState | { userId: string; email: string | undefined }> {
  const password = typeof formData.get('password') === 'string' ? (formData.get('password') as string) : '';
  const confirmation = typeof formData.get('confirm') === 'string' ? (formData.get('confirm') as string) : '';
  const problems = passwordProblems(password, confirmation);
  if (problems.length) return { error: `Your password needs: ${problems.join('; ').toLowerCase()}.` };

  const supabase = await createClient();
  const { data: current } = await supabase.auth.getUser();
  if (!current.user) return { error: 'This link has run out. Ask for a new one below.' };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === 'same_password')
      return { error: 'That is your current password. Choose a different one.' };
    if (error.code === 'weak_password')
      return {
        error: 'That password is too easy to guess. Use at least 10 characters with letters and numbers.',
      };
    console.error(`auth: password not saved (${error.code ?? error.status ?? 'error'})`);
    return { error: "Your password couldn't be saved. Try again." };
  }
  await joinFirstCompany(current.user.id);
  await logEvent(event, { actorId: current.user.id });
  return { userId: current.user.id, email: current.user.email };
}

export async function setPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await choosePassword(formData, 'auth.password_set');
  if (!('userId' in result)) return result;
  await sendWelcomeEmail(result.userId, result.email);
  redirect(await landing(null, false));
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await choosePassword(formData, 'auth.password_reset');
  if (!('userId' in result)) return result;
  redirect(await landing(null, false));
}

// ----- "Ask for a new link" on the set-password page (S3.2.3) ---------------------------------

export async function requestNewInviteLinkAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = emailField(formData);
  if (!email) return { error: 'Enter the email address your invite was sent to.' };
  const { ip } = await requestContext();
  if (!(await limiter('invite-resend').check(ip)).allowed) return { error: TOO_MANY };

  // Looked up with the server's own client: the visitor is signed out and must learn nothing.
  const admin = createAdminClient();
  const { data: invite } = await admin
    .from('invites')
    .select('id')
    .eq('email', email)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (invite) {
    const sent = await sendInviteEmail(invite.id, undefined, { extend: false });
    if (!sent.ok) console.error(`auth: new invite link not sent (${sent.reason})`);
  }
  return {
    notice: 'If that address has an open invite, a new link is on its way. It works for 24 hours.',
  };
}
