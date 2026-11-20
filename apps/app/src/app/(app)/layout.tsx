import { Suspense, type ReactNode } from 'react';
import { mockRunReader } from '@stratiq/mock-run';
import { NovaShell } from '@/components/nova/nova-shell';
import { RunProvider } from '@/components/nova/run-context';
import { NovaConsole } from '@/components/nova/console/nova-console';
import { SignOutButton } from '@/components/sign-out-button';
import { requireOnboardedMember } from '@/lib/auth/session';

/**
 * The app (S2.2.4): Nova's shell around every page, and the latest saved run for the company.
 *
 * Guard (S3.2.5): every page needs a signed-in member of a company that has finished onboarding.
 * Signed-out visitors go to sign-in, people mid-onboarding go back to it, staff go to the admin console.
 *
 * The run: until S9 every company gets the practice run (S2.2.6); S9 swaps in the real reader.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireOnboardedMember();
  const run = await mockRunReader.latest(session.membership.company.id);
  const founder = session.profile?.full_name?.split(' ')[0] || session.user.email.split('@')[0] || 'there';
  return (
    <RunProvider run={run}>
      <NovaShell
        company={session.membership.company.name}
        founder={founder}
        signOut={<SignOutButton className="link text-sm" />}
        console={
          <Suspense fallback={null}>
            <NovaConsole />
          </Suspense>
        }
      >
        {children}
      </NovaShell>
    </RunProvider>
  );
}
