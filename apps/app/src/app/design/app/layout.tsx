import { DrillProvider } from '@/components/nova/drill/drill';
import { Suspense, type ReactNode } from 'react';
import { mockRunReader, PRACTICE_COMPANY_ID } from '@stratiq/mock-run';
import { NovaShell } from '@/components/nova/nova-shell';
import { RunProvider } from '@/components/nova/run-context';
import { NovaConsole } from '@/components/nova/console/nova-console';
import { ChatProvider } from '@/components/nova/chat/chat-provider';
import { dataAge } from '@/lib/run/data-age';

/**
 * The practice tour (S2.2.5): every app screen on the practice run, with no sign-in. It shows only the
 * made-up practice company (docs/data/practice-company.md), never anyone's books. It lets Arnav and the
 * browser tests see each screen, and it is the base of the website's live product and demo (S2.7.1, W2.5).
 */
export default async function PracticeTourLayout({ children }: { children: ReactNode }) {
  const run = await mockRunReader.latest(PRACTICE_COMPANY_ID);
  // "Data as of … · Sample company data" (S9.4.3): the practice run never syncs.
  const age = dataAge({ state: 'ready', run }, [], 'UTC');
  return (
    <RunProvider run={run} age={age} base="/design/app">
      <DrillProvider>
        <ChatProvider mode="practice">
          <NovaShell
            company={run.company.name}
            founder="there"
            console={
              <Suspense fallback={null}>
                <NovaConsole />
              </Suspense>
            }
          >
            {children}
          </NovaShell>
        </ChatProvider>
      </DrillProvider>
    </RunProvider>
  );
}
