import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/sign-out-button';
import { muted } from '@/components/styles';
import { getSession, landingPathFor } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'No company yet · StratiqAI' };

/** A signed-in person who belongs to no company: their invite was cancelled or has run out. */
export default async function NoAccessPage() {
  const session = await getSession();
  if (!session) redirect('/sign-in');
  const landing = landingPathFor(session);
  if (landing !== '/no-access') redirect(landing);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 text-lg font-semibold">StratiqAI</div>
      <main className="w-full max-w-sm rounded-[var(--sq-radius)] border border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] p-6">
        <h1 className="text-xl font-semibold">Your login isn&apos;t linked to a company</h1>
        <p className={`mt-2 text-sm ${muted}`}>
          You&apos;re signed in as {session.user.email}, but there is no open invite for this address. It may
          have run out or been cancelled.
        </p>
        <p className={`mt-2 mb-5 text-sm ${muted}`}>
          Ask the person who invited you to send a new invite, then sign in again.
        </p>
        <SignOutButton />
      </main>
    </div>
  );
}
