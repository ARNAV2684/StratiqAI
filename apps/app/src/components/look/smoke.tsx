'use client';
import { useEffect, useRef } from 'react';
import { startCloud } from './plasma';
import { useBackgroundGraphics } from './use-background';

/** Nova's smoke behind a dark card (`panel deep plasma`). It starts once the page has settled. */
export function Smoke() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [graphics] = useBackgroundGraphics();
  useEffect(() => {
    if (!graphics) return;
    let smoke: ReturnType<typeof startCloud> = null;
    const wait = setTimeout(() => {
      if (canvas.current) smoke = startCloud(canvas.current, () => 'dark');
    }, 300);
    return () => {
      clearTimeout(wait);
      smoke?.stop();
    };
  }, [graphics]);
  // A stopped canvas can't be drawn on again, so each switch gets a fresh one.
  return <canvas key={String(graphics)} ref={canvas} aria-hidden="true" className="no-print" />;
}
