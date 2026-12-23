import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EndedNotice } from '@/components/auth/ended-notice';
import { SignInForm } from '@/components/sign-in-form';
import { link, muted } from '@/components/styles';
import { safeNext } from '@/lib/auth/paths';
import { getSession, landingPathFor } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Sign in · StratiqAI' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; ended?: string }>;
}) {
  const session = await getSession();
  if (session) redirect(landingPathFor(session));
  const { next, ended } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className={`mt-1 mb-5 text-sm ${muted}`}>Welcome back. Use the email your invite was sent to.</p>
      {ended ? <EndedNotice /> : null}
      <SignInForm next={safeNext(next)} area="app" />
      <p className="mt-5 text-sm">
        <Link href="/forgot-password" className={link}>
          Forgot your password?
        </Link>
      </p>
      <p className={`mt-3 text-xs ${muted}`}>
        StratiqAI is invite-only. No invite yet? Ask for early access on our website.
      </p>
    </>
  );
}
