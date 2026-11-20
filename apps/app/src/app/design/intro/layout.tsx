import type { ReactNode } from 'react';
import { mockRunReader, PRACTICE_COMPANY_ID } from '@stratiq/mock-run';
import { RunProvider } from '@/components/nova/run-context';

/** Nova's intro (Wake and Boot) on the practice run, with no sign-in; it leads into the practice tour. */
export default async function PracticeIntroLayout({ children }: { children: ReactNode }) {
  const run = await mockRunReader.latest(PRACTICE_COMPANY_ID);
  return (
    <RunProvider run={run} base="/design/app">
      {children}
    </RunProvider>
  );
}
