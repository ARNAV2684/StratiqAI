'use client';
import { useEffect, useRef } from 'react';
import { startCloud } from './plasma';

/** Nova's smoke behind a dark card (`panel deep plasma`). It starts once the page has settled. */
export function Smoke() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let smoke: ReturnType<typeof startCloud> = null;
    const wait = setTimeout(() => {
      if (canvas.current) smoke = startCloud(canvas.current, () => 'dark');
    }, 300);
    return () => {
      clearTimeout(wait);
      smoke?.stop();
    };
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="no-print" />;
}
