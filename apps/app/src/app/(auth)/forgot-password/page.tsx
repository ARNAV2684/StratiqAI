import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { alertInfo, input, label, link, muted } from '@/components/styles';
import { forgotPasswordAction } from '@/lib/auth/actions';

export const metadata: Metadata = { title: 'Forgot password · StratiqAI' };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string }>;
}) {
  const expired = (await searchParams).link === 'expired';
  return (
    <>
      <h1 className="text-xl font-semibold">Forgot your password?</h1>
      {expired ? (
        <p role="alert" className={`mt-3 ${alertInfo}`}>
          That reset link has run out or was already used. Ask for a new one below.
        </p>
      ) : null}
      <p className={`mt-1 mb-5 text-sm ${muted}`}>
        Enter your email and we&apos;ll send you a link to choose a new one.
      </p>
      <ActionForm
        action={forgotPasswordAction}
        submitLabel="Email me a reset link"
        pendingLabel="Sending…"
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
            autoComplete="username"
            required
            className={`mt-1 ${input}`}
          />
        </div>
      </ActionForm>
      <p className="mt-5 text-sm">
        <Link href="/sign-in" className={link}>
          Back to sign in
        </Link>
      </p>
    </>
  );
}
