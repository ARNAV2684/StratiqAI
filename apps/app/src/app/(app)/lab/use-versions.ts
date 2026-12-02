'use client';
/**
 * S10.3.3 · The company's saved what-if versions, newest first, 20 at a time, and whether this person may
 * save (`/api/what-if/versions`). `reload` reads them again after a save.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { VersionView } from '@/lib/what-if/history';

export interface VersionsState {
  /** Null until the first answer. */
  canSave: boolean | null;
  versions: VersionView[];
  more: boolean;
  loading: boolean;
  failed: boolean;
}

type Answer = { ok: true; canSave: boolean; versions: VersionView[]; more: boolean } | { ok: false };

async function read(practice: boolean, before?: number): Promise<Answer> {
  const q = new URLSearchParams();
  if (practice) q.set('practice', '1');
  if (before !== undefined) q.set('before', String(before));
  const response = await fetch(`/api/what-if/versions?${q}`);
  return (await response.json()) as Answer;
}

/** `onFirst` hears the version in use (or null) once, when the first page arrives. */
export function useVersions(practice: boolean, onFirst: (current: VersionView | null) => void) {
  const [state, setState] = useState<VersionsState>({
    canSave: null,
    versions: [],
    more: false,
    loading: true,
    failed: false,
  });
  const first = useRef(onFirst);
  const heard = useRef(false);
  useEffect(() => {
    first.current = onFirst;
  });

  const load = useCallback(
    async (before?: number) => {
      try {
        const answer = await read(practice, before);
        if (!answer.ok) throw new Error('refused');
        setState((s) => ({
          canSave: answer.canSave,
          versions: before === undefined ? answer.versions : [...s.versions, ...answer.versions],
          more: answer.more,
          loading: false,
          failed: false,
        }));
        if (!heard.current && before === undefined) {
          heard.current = true;
          first.current(answer.versions[0] ?? null);
        }
      } catch {
        setState((s) => ({ ...s, loading: false, failed: true }));
      }
    },
    [practice],
  );

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  return {
    ...state,
    reload: () => load(),
    showMore: () => load(state.versions.at(-1)?.version),
  };
}
