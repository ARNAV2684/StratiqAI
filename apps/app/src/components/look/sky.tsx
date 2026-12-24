'use client';
import { useEffect, useRef } from 'react';
import { useMode } from '@stratiq/ui/nova/mode';
import { startCloud } from './plasma';
import { useBackgroundGraphics } from './use-background';

/** The slow cloud behind the glass (the redesign, 8 Dec 2026). It starts once the page has settled. */
export function Sky() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cloud = useRef<ReturnType<typeof startCloud>>(null);
  const [mode] = useMode();
  const [graphics] = useBackgroundGraphics();

  useEffect(() => {
    if (!graphics) return;
    const begin = () => {
      const look = () => (document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light');
      if (canvas.current) cloud.current = startCloud(canvas.current, look);
    };
    const wait = setTimeout(begin, 300);
    return () => {
      clearTimeout(wait);
      cloud.current?.stop();
      cloud.current = null;
    };
  }, [graphics]);

  // A still cloud (reduced motion) must be drawn again when the look changes.
  useEffect(() => cloud.current?.redraw(), [mode]);

  // A stopped canvas can't be drawn on again, so each switch gets a fresh one.
  return <canvas key={String(graphics)} ref={canvas} className="sky no-print" aria-hidden="true" />;
}
