import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Sky } from '@/components/look/sky';
import { buttonPrimary, link, muted } from '@/components/styles';
import { getSession, landingPathFor } from '@/lib/auth/session';

/** The front door. Signed-in people go straight to where they belong. */
export default async function RootPage() {
  const session = await getSession();
  if (session) redirect(landingPathFor(session));
  return (
    <main className="mx-auto max-w-2xl p-8">
      <Sky />
      <h1 className="text-2xl font-semibold">StratiqAI</h1>
      <p className={`mt-2 ${muted}`}>Your numbers, your runway, your AI CFO. The app is invite-only.</p>
      <p className="mt-6">
        <Link className={buttonPrimary} href="/sign-in">
          Sign in
        </Link>
      </p>
      <p className={`mt-8 text-sm ${muted}`}>
        For the team:{' '}
        <Link className={link} href="/admin/sign-in">
          admin console
        </Link>{' '}
        ·{' '}
        <Link className={link} href="/health">
          health
        </Link>
      </p>
    </main>
  );
}
