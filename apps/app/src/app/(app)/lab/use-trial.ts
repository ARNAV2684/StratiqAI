'use client';
/**
 * S10.3.2 · Asks the server for a trial run while the founder edits (docs/engine/assumptions.md, "Trying is
 * free"). At most one request is in flight: a new edit cancels the one before, so an older answer never lands
 * after a newer one. Nothing is saved. The page never works a number out itself (rule 6).
 */
import { useEffect, useState } from 'react';
import type { WhatIfView } from '@/lib/what-if/trial';

/** What the editor sends: the input names the server's list of what may change uses. */
export interface WhatIfInput {
  revenueGrowthPpm: number | null;
  costGrowthPpm: number | null;
  capFirstYearPpm: number | null;
  capSecondYearPpm: number | null;
  hires: { people: number; monthlyCostCents: number; startMonth: string }[];
}

export interface TrialState {
  /** The latest answer that worked; kept while a newer one is on its way. */
  view: WhatIfView | null;
  /** Why the latest what-if was refused, in plain words; empty when it worked. */
  problems: string[];
  /** True until the answer for the current what-if has arrived. */
  pending: boolean;
}

/** Long enough that dragging a slider sends a handful of requests, short enough to feel instant. */
const WAIT_MS = 120;

interface Answered {
  view: WhatIfView | null;
  problems: string[];
  /** The request the answer is for. */
  key: string | null;
}

export function useTrial(whatIf: WhatIfInput, practice: boolean): TrialState {
  const [answered, setAnswered] = useState<Answered>({ view: null, problems: [], key: null });
  const body = JSON.stringify({ whatIf, practice });
  useEffect(() => {
    const abort = new AbortController();
    const refused = (problems: string[]) => setAnswered((s) => ({ view: s.view, problems, key: body }));
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/what-if/trial', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body,
          signal: abort.signal,
        });
        const answer = (await response.json()) as WhatIfView | { ok: false; problems?: string[] };
        if (abort.signal.aborted) return;
        if (answer.ok) setAnswered({ view: answer, problems: [], key: body });
        else refused(answer.problems?.length ? answer.problems : ['That what-if couldn’t be worked out.']);
      } catch {
        if (!abort.signal.aborted) refused(['That what-if couldn’t be worked out just now. Try again.']);
      }
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [body]);
  return { view: answered.view, problems: answered.problems, pending: answered.key !== body };
}
