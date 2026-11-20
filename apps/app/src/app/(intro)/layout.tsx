import type { ReactNode } from 'react';
import { mockRunReader } from '@stratiq/mock-run';
import { RunProvider } from '@/components/nova/run-context';
import { requireOnboardedMember } from '@/lib/auth/session';

/**
 * Nova's intro, Wake and Boot (S2.2.5): full-screen, without the app's shell, for a signed-in member whose
 * company has finished onboarding. Shown once after the first sign-in (`lib/intro.ts`).
 */
export default async function IntroLayout({ children }: { children: ReactNode }) {
  const session = await requireOnboardedMember();
  const run = await mockRunReader.latest(session.membership.company.id);
  return <RunProvider run={run}>{children}</RunProvider>;
}
