import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPANY_ROLE_LABELS, isCompanyRole } from '@stratiq/db';
import { Sky } from '@/components/look/sky';
import { buttonPrimary, muted } from '@/components/styles';
import { APP_HOME } from '@/lib/auth/paths';
import { requireUser } from '@/lib/auth/session';
import { acceptInvitesAction } from '@/lib/invites/accept';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'Accept invites · StratiqAI' };

/**
 * Invites waiting for a login that already exists (security sprint SEC2.E): "Example Robotics invited you as
 * Advisor (CFO)". Shown only to the signed-in person, for their own address; joining needs their click.
 */
export default async function AcceptInvitesPage({
  searchParams,
}: {
  searchParams: Promise<{ failed?: string }>;
}) {
  const session = await requireUser('/sign-in?next=/accept-invites');
  const { failed } = await searchParams;
  const admin = createAdminClient({ userId: session.user.id });
  const { data } = await admin
    .from('invites')
    .select('id, role, company:companies(name)')
    .eq('email', session.user.email.toLowerCase())
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: true });
  const waiting = data ?? [];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Sky />
      <div className="mb-6 text-lg font-semibold">StratiqAI</div>
      <main className="panel w-full max-w-md p-lg">
        {waiting.length === 0 ? (
          <>
            <h1 className="text-xl font-semibold">No invites waiting</h1>
            <p className={`mt-2 mb-5 text-sm ${muted}`}>
              The companies you&apos;ve joined are in the list at the foot of the menu.
            </p>
            <Link href={APP_HOME} className={buttonPrimary}>
              Open StratiqAI
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">
              {waiting.length === 1
                ? 'An invite is waiting for you'
                : `${waiting.length} invites are waiting for you`}
            </h1>
            <p className={`mt-2 text-sm ${muted}`}>For {session.user.email}:</p>
            <ul className="mt-sm space-y-2xs" data-slot="invites-waiting">
              {waiting.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-sm text-sm">
                  <span className="min-w-0 truncate font-medium">{i.company?.name ?? 'A company'}</span>
                  <span className={`shrink-0 text-xs ${muted}`}>
                    {isCompanyRole(i.role) ? COMPANY_ROLE_LABELS[i.role] : i.role}
                  </span>
                </li>
              ))}
            </ul>
            <p className={`mt-sm text-sm ${muted}`}>
              Accepting lets each company see that you work with them, and lets you see their books in
              StratiqAI. You can leave a company at any time from its Team page.
            </p>
            {failed && (
              <p role="alert" className="mt-sm text-sm text-bad">
                That didn&apos;t work. Try again in a minute.
              </p>
            )}
            <form action={acceptInvitesAction} className="mt-md">
              <button type="submit" className={buttonPrimary}>
                {waiting.length === 1 ? 'Accept the invite' : 'Accept all'}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
