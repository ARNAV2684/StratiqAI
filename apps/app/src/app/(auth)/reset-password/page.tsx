import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ActionForm } from '@/components/action-form';
import { PasswordFields } from '@/components/password-fields';
import { muted } from '@/components/styles';
import { resetPasswordAction } from '@/lib/auth/actions';
import { codePathFor, readLogin } from '@/lib/auth/two-step';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Choose a new password · StratiqAI' };

export default async function ResetPasswordPage() {
  // The reset link signs the person in for this one job. No session: the link ran out.
  const login = await readLogin(await createClient());
  if (!login) redirect('/forgot-password?link=expired');
  if (login.codeNeeded) redirect(codePathFor('/sign-in?next=/reset-password'));
  return (
    <>
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <p className={`mt-1 mb-5 text-sm ${muted}`}>For {login.user.email}.</p>
      <ActionForm action={resetPasswordAction} submitLabel="Save new password" pendingLabel="Saving…">
        <PasswordFields />
      </ActionForm>
    </>
  );
}
