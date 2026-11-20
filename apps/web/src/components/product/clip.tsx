'use client';
/**
 * A short silent clip of the app (S2.4; Arnav, 21 Nov 2026: "short, short snippets of our demo app"),
 * recorded from the practice tour by scripts/web-clips/record.mjs. It shows its still first, starts playing
 * when it comes into view, pauses when it leaves, and has its own pause button (WCAG 2.2.2). Under reduced
 * motion it shows only the still until the visitor presses play.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pause, Play } from 'lucide-react';

const REDUCE = '(prefers-reduced-motion: reduce)';
function useReducedMotion() {
  return useSyncExternalStore(
    (on) => {
      const m = window.matchMedia(REDUCE);
      m.addEventListener('change', on);
      return () => m.removeEventListener('change', on);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

export function Clip({
  id,
  width,
  height,
  label,
}: {
  /** The file name in /public/clips, without extension. */
  id: string;
  width: number;
  height: number;
  /** What the clip shows, for screen readers. */
  label: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  // Reduced motion starts paused (the still only); the visitor can still press play.
  const reduce = useReducedMotion();
  const [choice, setChoice] = useState<'play' | 'pause' | null>(null);
  const paused = choice ? choice === 'pause' : reduce;

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (visible && !paused) {
      el.play().catch(() => setChoice('pause'));
    } else {
      el.pause();
    }
  }, [visible, paused]);

  return (
    <figure className="relative overflow-hidden rounded-[14px] border border-rule bg-paper shadow-[0_24px_60px_-36px_oklch(19%_0.012_260/0.45)]">
      <div className="flex items-center gap-2xs border-b border-rule px-sm py-xs" aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-rule-2" />
        <span className="h-2 w-2 rounded-full bg-rule-2" />
        <span className="h-2 w-2 rounded-full bg-rule-2" />
        <span className="ml-xs text-xs text-muted">StratiqAI · practice company</span>
      </div>
      <video
        ref={video}
        width={width}
        height={height}
        poster={`/clips/${id}.jpg`}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        className="block h-auto w-full"
      >
        <source src={`/clips/${id}.webm`} type="video/webm" />
        <source src={`/clips/${id}.mp4`} type="video/mp4" />
      </video>
      <button
        type="button"
        onClick={() => setChoice(paused ? 'play' : 'pause')}
        aria-label={paused ? `Play: ${label}` : `Pause: ${label}`}
        className="icon-btn absolute bottom-sm right-sm bg-paper-2/90 shadow-sm"
      >
        {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
      </button>
    </figure>
  );
}
