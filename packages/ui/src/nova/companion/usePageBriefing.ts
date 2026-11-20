'use client';
import { useEffect, useRef } from 'react';
import { useNova, type NovaLine } from './store';

/**
 * Registers a page's briefing (S2.2.3). It plays the first time the page is opened in a visit, and
 * again whenever the founder presses "Brief me". Every figure in a line comes from the run.
 */
export function usePageBriefing(
  page: string,
  lines: NovaLine[],
  opts: { auto?: boolean; delay?: number } = {},
) {
  const linesRef = useRef(lines);
  useEffect(() => {
    linesRef.current = lines;
  });
  const { auto = true, delay = 900 } = opts;

  useEffect(() => {
    const { briefed, markBriefed } = useNova.getState();
    let t: ReturnType<typeof setTimeout> | undefined;
    if (auto && !briefed[page]) {
      t = setTimeout(() => {
        markBriefed(page);
        useNova.getState().brief(linesRef.current);
      }, delay);
    }
    const replay = () => useNova.getState().brief(linesRef.current);
    window.addEventListener('nova:brief', replay);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener('nova:brief', replay);
      useNova.getState().dismiss();
    };
  }, [page, auto, delay]);
}
