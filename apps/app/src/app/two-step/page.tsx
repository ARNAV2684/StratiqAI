import type { Metadata } from 'next';
import Link from 'next/link';
import { Sky } from '@/components/look/sky';
import { buttonQuiet } from '@/components/styles';
import { IsOn } from '@/components/two-step/is-on';
import { SetUp } from '@/components/two-step/set-up';
import { landingPathFor, requireUser } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Two-step sign-in · StratiqAI' };

/** A person's own two-step sign-in (SEC3.A). For clients and staff alike, so it sits outside both. */
export default async function TwoStepPage() {
  const session = await requireUser('/sign-in?next=/two-step');
  const home = landingPathFor(session);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Sky />
      <div className="mb-6 text-lg font-semibold">StratiqAI</div>
      <main className="panel w-full max-w-md p-lg">
        {session.twoStepOn ? (
          <IsOn home={home} />
        ) : (
          <>
            <SetUp />
            <Link href={home} className={`mt-md inline-block ${buttonQuiet}`}>
              Not now
            </Link>
          </>
        )}
      </main>
    </div>
  );
}
