import { Suspense, type ReactNode } from 'react';
import { mockRunReader, PRACTICE_COMPANY_ID } from '@stratiq/mock-run';
import { NovaShell } from '@/components/nova/nova-shell';
import { RunProvider } from '@/components/nova/run-context';
import { NovaConsole } from '@/components/nova/console/nova-console';

/**
 * The practice tour (S2.2.5): every app screen on the practice run, with no sign-in. It shows only the
 * made-up practice company (docs/data/practice-company.md), never anyone's books. It lets Arnav and the
 * browser tests see each screen, and it is the base of the website's live product and demo (S2.7.1, W2.5).
 */
export default async function PracticeTourLayout({ children }: { children: ReactNode }) {
  const run = await mockRunReader.latest(PRACTICE_COMPANY_ID);
  return (
    <RunProvider run={run} base="/design/app">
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
    </RunProvider>
  );
}
