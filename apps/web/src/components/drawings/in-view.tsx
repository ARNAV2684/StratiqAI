'use client';
/**
 * Plays a drawing's animation once, when it scrolls into view (S2.4 moving drawings). The drawing's parts
 * sit in their finished state by default; the animations in globals.css (`[data-in='true'] .dr-*`) only run
 * after this marks it in view, and never under reduced motion.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

export function InView({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} data-in={seen ? 'true' : 'false'} className={className}>
      {children}
    </div>
  );
}
