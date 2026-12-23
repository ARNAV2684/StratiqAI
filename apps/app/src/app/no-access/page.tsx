import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Sky } from '@/components/look/sky';
import { SignOutButton } from '@/components/sign-out-button';
import { muted } from '@/components/styles';
import { getSession, landingPathFor } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'No company yet · StratiqAI' };

/** A signed-in person who belongs to no open company: their invite was cancelled or ran out, or we closed it. */
export default async function NoAccessPage() {
  const session = await getSession();
  if (!session) redirect('/sign-in');
  const landing = landingPathFor(session);
  if (landing !== '/no-access') redirect(landing);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Sky />
      <div className="mb-6 text-lg font-semibold">StratiqAI</div>
      <main className="panel w-full max-w-sm p-lg">
        <h1 className="text-xl font-semibold">Your login isn&apos;t linked to a company</h1>
        <p className={`mt-2 text-sm ${muted}`}>
          You&apos;re signed in as {session.user.email}, but there is no open invite for this address. It may
          have run out or been cancelled, or the company&apos;s StratiqAI account may be closed.
        </p>
        <p className={`mt-2 mb-5 text-sm ${muted}`}>
          Ask the person who invited you to send a new invite, then sign in again. If the account was closed,
          write to our team to open it again.
        </p>
        <SignOutButton />
      </main>
    </div>
  );
}
