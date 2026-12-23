import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EndedNotice } from '@/components/auth/ended-notice';
import { LookToggle } from '@/components/look/look-toggle';
import { AuthOrb } from '@/components/nova/auth-orb';
import { SignInForm } from '@/components/sign-in-form';
import { safeNext } from '@/lib/auth/paths';
import { getSession, landingPathFor } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Staff sign in · StratiqAI Admin' };

/** Staff sign in here (S3.4.1). It is the same login system; only the destination differs. */
export default async function AdminSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; ended?: string }>;
}) {
  const session = await getSession();
  if (session) redirect(landingPathFor(session, true));
  const { next, ended } = await searchParams;
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="fixed right-md top-md">
        <LookToggle />
      </div>
      <div className="mb-lg flex flex-col items-center gap-xs">
        <AuthOrb />
        <div className="flex items-center gap-2">
          <span className="text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</span>
          <span className="chip chip-warn">Admin console</span>
        </div>
      </div>
      <main className="panel w-full max-w-sm p-lg">
        <h1 className="text-xl">Staff sign in</h1>
        <p className="mt-1 mb-5 text-sm text-muted">For the StratiqAI team. Clients sign in to the app.</p>
        {ended ? <EndedNotice /> : null}
        <SignInForm next={safeNext(next)} area="admin" />
      </main>
    </div>
  );
}
