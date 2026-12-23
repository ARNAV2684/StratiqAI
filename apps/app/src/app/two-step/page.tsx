import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Sky } from '@/components/look/sky';
import { SignOutButton } from '@/components/sign-out-button';
import { buttonQuiet } from '@/components/styles';
import { IsOn } from '@/components/two-step/is-on';
import { SetUp } from '@/components/two-step/set-up';
import { landing } from '@/lib/auth/landing';
import { safeNext } from '@/lib/auth/paths';
import { codePathFor, readLogin, twoStepRequired } from '@/lib/auth/two-step';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Two-step sign-in · StratiqAI' };

const SIGN_IN = '/sign-in?next=/two-step';

/**
 * A person's own two-step sign-in (SEC3.A). For clients and staff alike, so it sits outside both. It reads
 * the login rather than the session: someone who must set it up has no session until they do (SEC3.B).
 */
export default async function TwoStepPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const supabase = await createClient();
  const login = await readLogin(supabase);
  if (!login) redirect(SIGN_IN);
  if (login.codeNeeded) redirect(codePathFor(SIGN_IN));
  const next = safeNext((await searchParams).next);
  const home = login.setUpNeeded ? null : await landing(next, next?.startsWith('/admin') ?? false);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Sky />
      <div className="mb-6 text-lg font-semibold">StratiqAI</div>
      <main className="panel w-full max-w-md p-lg">
        {login.twoStepOn && home ? (
          <IsOn home={home} required={await twoStepRequired(supabase)} />
        ) : (
          <>
            <SetUp required={login.setUpNeeded} next={next} />
            <div className="mt-md">
              {home ? (
                <Link href={home} className={buttonQuiet}>
                  Not now
                </Link>
              ) : (
                <SignOutButton />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
