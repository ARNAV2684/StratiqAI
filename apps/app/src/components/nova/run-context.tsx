'use client';
/**
 * The saved run every screen reads (S2.2.4). The (app) layout loads the company's run on the server and
 * hands it down; screens look values up with `useRun()` and the lookups in `@stratiq/mock-run`. They never
 * calculate (rule 6).
 *
 * Since S9 chunk A the run is the company's own (`lib/run/company-run.ts`), or the practice run for the
 * practice company, or none yet ("still reading your books"). With none, `RunGate` keeps every page that
 * needs numbers behind the "still reading" screen, so `useRun()` is only ever called with a run in place.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { SavedRun } from '@stratiq/mock-run';
import type { DataAge } from '@/lib/run/data-age';

const RunContext = createContext<SavedRun | null>(null);
const AgeContext = createContext<DataAge | null>(null);
/** Where the app's pages live: '' in the signed-in app, '/design/app' in the practice tour. */
const BaseContext = createContext('');

export function RunProvider({
  run,
  age = null,
  base = '',
  children,
}: {
  /** The company's run, or null while its books are still being read. */
  run: SavedRun | null;
  /** "Data as of … · Last synced …" (S9.4.3); the practice tour has none. */
  age?: DataAge | null;
  base?: string;
  children: ReactNode;
}) {
  return (
    <RunContext.Provider value={run}>
      <AgeContext.Provider value={age}>
        <BaseContext.Provider value={base}>{children}</BaseContext.Provider>
      </AgeContext.Provider>
    </RunContext.Provider>
  );
}

/** A path inside the app, under the tour's prefix when there is one. */
export function useAppHref(): (to: string) => string {
  const base = useContext(BaseContext);
  return (to: string) => (to.startsWith('/') ? `${base}${to}` : to);
}

/** The run, for a page that needs numbers (`RunGate` keeps such pages away until there is one). */
export function useRun(): SavedRun {
  const run = useContext(RunContext);
  if (!run)
    throw new Error('useRun() needs a run: the (app) layout provides one, and RunGate guards the rest.');
  return run;
}

/** The run, or null while the company's books are still being read: for the shell and number-free pages. */
export function useMaybeRun(): SavedRun | null {
  return useContext(RunContext);
}

/** The founder's first name, for the greeting; 'there' when it isn't known. */
const FounderContext = createContext('there');
export const FounderProvider = FounderContext.Provider;
export const useFounder = (): string => useContext(FounderContext);

export function useDataAge(): DataAge | null {
  return useContext(AgeContext);
}
