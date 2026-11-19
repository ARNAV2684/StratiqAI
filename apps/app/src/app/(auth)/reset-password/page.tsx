import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ActionForm } from '@/components/action-form';
import { PasswordFields } from '@/components/password-fields';
import { muted } from '@/components/styles';
import { resetPasswordAction } from '@/lib/auth/actions';
import { getSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Choose a new password · StratiqAI' };

export default async function ResetPasswordPage() {
  // The reset link signs the person in for this one job. No session: the link ran out.
  const session = await getSession();
  if (!session) redirect('/forgot-password?link=expired');
  return (
    <>
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <p className={`mt-1 mb-5 text-sm ${muted}`}>For {session.user.email}.</p>
      <ActionForm action={resetPasswordAction} submitLabel="Save new password" pendingLabel="Saving…">
        <PasswordFields />
      </ActionForm>
    </>
  );
}
