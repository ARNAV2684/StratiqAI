'use client';
/**
 * Home's heavy sections (the live product and the chaptered demo carry the app's charts) load only when
 * you scroll near them, so the page opens fast and other pages that link to Home don't fetch them early
 * (S2.5.2 page-speed budget). A placeholder of the same height holds the space, so nothing jumps.
 */
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { HomeFacts } from '@/lib/home-facts';

const LiveProduct = dynamic(() => import('./live-product').then((m) => m.LiveProduct), { ssr: false });
const Chapters = dynamic(() => import('./chapters').then((m) => m.Chapters), { ssr: false });

const PIECES = { live: LiveProduct, chapters: Chapters } as const;

export function WhenVisible({
  piece,
  facts,
  minHeight,
}: {
  piece: keyof typeof PIECES;
  facts: HomeFacts;
  minHeight: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Piece = PIECES[piece];
  return (
    <div ref={ref} style={{ minHeight }}>
      {show ? <Piece facts={facts} /> : null}
    </div>
  );
}
