'use client';
/**
 * S10.3.2 · Asks the server for a trial run while the founder edits (docs/engine/assumptions.md, "Trying is
 * free"). At most one request is in flight: a new edit cancels the one before, so an older answer never lands
 * after a newer one. An entry with a field problem is never sent, and an entry that can't be worked out has no
 * answer: an older one is never kept in its place (app review of 23 Dec 2026, item 09). Nothing is saved. The page never works a number out itself (rule 6).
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
  /** The latest answer, kept while a newer one is on its way; null when the latest what-if was refused. */
  view: WhatIfView | null;
  /** The what-if `view` answers: what a title or sentence about the answer must name. */
  answeredFor: WhatIfInput | null;
  /** Why the latest what-if was refused, in plain words; empty when it worked. */
  problems: string[];
  /** True until the answer for the current what-if has arrived. */
  pending: boolean;
}

/** Long enough that dragging a slider sends a handful of requests, short enough to feel instant. */
const WAIT_MS = 120;

interface Answered {
  view: WhatIfView | null;
  answeredFor: WhatIfInput | null;
  problems: string[];
  /** The request the answer is for. */
  key: string | null;
}

const NONE = { view: null, answeredFor: null, problems: [] };

/** `valid`: every field of the what-if is one the server would take (`fieldProblems` found nothing). */
export function useTrial(whatIf: WhatIfInput, practice: boolean, valid: boolean): TrialState {
  const [answered, setAnswered] = useState<Answered>({ ...NONE, key: null });
  const body = JSON.stringify({ whatIf, practice });
  useEffect(() => {
    if (!valid) return;
    const abort = new AbortController();
    const refused = (problems: string[]) => setAnswered({ ...NONE, problems, key: body });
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
        if (answer.ok)
          setAnswered({ view: answer, answeredFor: JSON.parse(body).whatIf, problems: [], key: body });
        else refused(answer.problems?.length ? answer.problems : ['That what-if couldn’t be worked out.']);
      } catch {
        if (!abort.signal.aborted) refused(['That what-if couldn’t be worked out just now. Try again.']);
      }
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [body, valid]);
  if (!valid) return { ...NONE, pending: false };
  const pending = answered.key !== body;
  return {
    view: answered.view,
    answeredFor: answered.answeredFor,
    problems: pending ? [] : answered.problems,
    pending,
  };
}
