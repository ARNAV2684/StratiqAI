import { Suspense, type ReactNode } from 'react';
import { IdleSignOut } from '@/components/auth/idle-sign-out';
import { NovaShell } from '@/components/nova/nova-shell';
import { DrillProvider } from '@/components/nova/drill/drill';
import { RunGate } from '@/components/nova/run-gate';
import { RunProvider } from '@/components/nova/run-context';
import { NovaConsole } from '@/components/nova/console/nova-console';
import { ChatProvider } from '@/components/nova/chat/chat-provider';
import { SignOutButton } from '@/components/sign-out-button';
import { CompanySwitcher } from '@/components/company/company-switcher';
import { requireOnboardedMember } from '@/lib/auth/session';
import { loadAppRun } from '@/lib/run/load';

/**
 * The app (S2.2.4): Nova's shell around every page, and the company's latest saved run.
 *
 * Guard (S3.2.5): every page needs a signed-in member of a company that has finished onboarding.
 * Signed-out visitors go to sign-in, people mid-onboarding go back to it, staff go to the admin console.
 *
 * The run (S9 chunk A): the practice company keeps the practice run; every other company reads its own
 * latest successful run. With none yet, `RunGate` shows "Still reading your books" on every page that
 * needs numbers (Connections and Settings stay open).
 *
 * S9 piece F: a failed update, missing connections and a run that can't be read show as notes or a
 * friendly box inside the shell (`RunGate`); `loading.tsx` and `error.tsx` cover loading and page errors.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireOnboardedMember();
  const { run, age, isTestCompany, broken } = await loadAppRun(session);
  // Review fix 8 (6 Dec 2026): the first name from the profile, never a piece of the email address
  // ("Hello, arug2004"); with no name saved, "Hello there".
  const founder = session.profile?.full_name?.trim().split(/\s+/)[0] || 'there';
  return (
    <RunProvider run={run} age={age}>
      <IdleSignOut />
      <DrillProvider>
        <ChatProvider mode="member">
          <NovaShell
            company={session.membership.company.name}
            switcher={
              <CompanySwitcher
                className="mb-sm"
                active={session.membership}
                memberships={session.memberships}
              />
            }
            founder={founder}
            isTestCompany={isTestCompany}
            feedback
            signOut={<SignOutButton className="link whitespace-nowrap text-xs" />}
            console={
              <Suspense fallback={null}>
                <NovaConsole />
              </Suspense>
            }
          >
            <RunGate broken={broken}>{children}</RunGate>
          </NovaShell>
        </ChatProvider>
      </DrillProvider>
    </RunProvider>
  );
}
