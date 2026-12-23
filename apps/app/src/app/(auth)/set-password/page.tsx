import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ActionForm } from '@/components/action-form';
import { PasswordFields } from '@/components/password-fields';
import { alertInfo, buttonSecondary, input, label, link, muted } from '@/components/styles';
import { requestNewInviteLinkAction, setPasswordAction } from '@/lib/auth/actions';
import { codePathFor, readLogin } from '@/lib/auth/two-step';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Set your password · StratiqAI' };

/**
 * Where an invite lands (S3.2.3). With a session from the invite link, the person chooses their
 * own password. Without one, the link ran out or was already used: they can ask for a new one.
 */
export default async function SetPasswordPage() {
  const login = await readLogin(await createClient());
  if (login?.codeNeeded) redirect(codePathFor('/sign-in'));

  if (!login) {
    return (
      <>
        <h1 className="text-xl font-semibold">This invite link has run out</h1>
        <p role="alert" className={`mt-3 ${alertInfo}`}>
          Invite links work once and for 24 hours. Yours has run out or was already used.
        </p>
        <p className={`mt-4 mb-4 text-sm ${muted}`}>
          Enter the email your invite was sent to and we&apos;ll send a fresh link.
        </p>
        <ActionForm
          action={requestNewInviteLinkAction}
          submitLabel="Ask for a new link"
          pendingLabel="Sending…"
          buttonClassName={buttonSecondary}
          hideFormAfterNotice
        >
          <div>
            <label htmlFor="email" className={label}>
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className={`mt-1 ${input}`}
            />
          </div>
        </ActionForm>
        <p className="mt-5 text-sm">
          Already set your password?{' '}
          <Link href="/sign-in" className={link}>
            Sign in
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Set your password</h1>
      <p className={`mt-1 mb-5 text-sm ${muted}`}>
        Welcome to StratiqAI. Choose a password for {login.user.email}. Only you will know it.
      </p>
      <ActionForm action={setPasswordAction} submitLabel="Save password and continue" pendingLabel="Saving…">
        <PasswordFields />
      </ActionForm>
    </>
  );
}
