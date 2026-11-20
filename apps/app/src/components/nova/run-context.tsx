'use client';
/**
 * The saved run every screen reads (S2.2.4). The (app) layout loads the latest run on the server and hands
 * it down; screens look values up with `useRun()` and the lookups in `@stratiq/mock-run`. They never
 * calculate (rule 6). Until S9 the run is the practice run (S2.2.6).
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { SavedRun } from '@stratiq/mock-run';

const RunContext = createContext<SavedRun | null>(null);
/** Where the app's pages live: '' in the signed-in app, '/design/app' in the practice tour. */
const BaseContext = createContext('');

export function RunProvider({
  run,
  base = '',
  children,
}: {
  run: SavedRun;
  base?: string;
  children: ReactNode;
}) {
  return (
    <RunContext.Provider value={run}>
      <BaseContext.Provider value={base}>{children}</BaseContext.Provider>
    </RunContext.Provider>
  );
}

/** A path inside the app, under the tour's prefix when there is one. */
export function useAppHref(): (to: string) => string {
  const base = useContext(BaseContext);
  return (to: string) => (to.startsWith('/') ? `${base}${to}` : to);
}

export function useRun(): SavedRun {
  const run = useContext(RunContext);
  if (!run) throw new Error('useRun() needs a RunProvider (the (app) layout puts one in place).');
  return run;
}
