import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignInForm } from '@/components/sign-in-form';
import { safeNext } from '@/lib/auth/paths';
import { getSession, landingPathFor } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Staff sign in · StratiqAI Admin' };

/** Staff sign in here (S3.4.1). It is the same login system; only the destination differs. */
export default async function AdminSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const session = await getSession();
  if (session) redirect(landingPathFor(session, true));
  const { next } = await searchParams;
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 flex items-center gap-2">
        <span className="text-lg font-semibold">StratiqAI</span>
        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-slate-900">
          Admin
        </span>
      </div>
      <main className="w-full max-w-sm rounded-lg border border-slate-300 bg-white p-6">
        <h1 className="text-xl font-semibold">Staff sign in</h1>
        <p className="mt-1 mb-5 text-sm text-slate-600">
          For the StratiqAI team. Clients sign in to the app.
        </p>
        <SignInForm next={safeNext(next)} area="admin" />
      </main>
    </div>
  );
}
