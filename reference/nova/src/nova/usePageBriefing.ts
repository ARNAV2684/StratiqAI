import { useEffect, useRef } from 'react';
import { useApp } from '@/state/app';
import { useNova, type NovaLine } from './store';

/**
 * Registers a page's briefing. It plays automatically the first time the page is opened in a session,
 * and again whenever the founder presses "Brief me".
 */
export function usePageBriefing(page: string, lines: NovaLine[], opts: { auto?: boolean; delay?: number } = {}) {
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const { auto = true, delay = 900 } = opts;

  useEffect(() => {
    const { briefed, markBriefed } = useApp.getState();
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
