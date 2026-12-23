import type { ReactNode } from 'react';
import { IdleSignOut } from '@/components/auth/idle-sign-out';
import { RunProvider } from '@/components/nova/run-context';
import { requireOnboardedMember } from '@/lib/auth/session';
import { loadAppRun } from '@/lib/run/load';

/**
 * Nova's intro, Wake and Boot (S2.2.5): full-screen, without the app's shell, for a signed-in member whose
 * company has finished onboarding. Shown once after the first sign-in (`lib/intro.ts`).
 *
 * Wake and Boot tell the run's story from its facts (the overnight checks, the top alert, what was read).
 * A run without facts, or no run yet (a real company's, until chunk G), gets a short welcome with no
 * numbers instead of the practice company's story (S9 chunk A; Arnav, 30 Nov 2026: "Show a short version").
 */
export default async function IntroLayout({ children }: { children: ReactNode }) {
  const session = await requireOnboardedMember();
  const { run, age } = await loadAppRun(session);
  return (
    <RunProvider run={run} age={age}>
      <IdleSignOut />
      {children}
    </RunProvider>
  );
}
