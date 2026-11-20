// Nova, the mascot: Holo Tally in orb blue. A terminal drawn in light, floating above a small emitter.
// The face is the screen; the mouth is a live chart: it trends up when idle, shows a loader while thinking,
// becomes an equaliser while speaking, and drops in ruby red with a worried face on an alert.
import { useEffect, useId, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import clsx from 'clsx';
import type { Mood } from './store';

interface Props {
  mood: Mood;
  size: number;
  className?: string;
  /** Eyes follow the pointer when nothing else asks for them. */
  follow?: boolean;
  /** Where to look, -1..1 on each axis; overrides the pointer. */
  look?: { x: number; y: number } | null;
}

const SCAN_LINES = Array.from({ length: 13 }, (_, i) => 16 + i * 5);
const EQ = [43, 50.5, 58, 65.5, 73];

export default function NovaMascot({ mood, size, className, follow = true, look = null }: Props) {
  const reduce = useReducedMotion() ?? false;
  const clip = `nova-screen-${useId().replace(/:/g, '')}`;
  const root = useRef<SVGSVGElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  // Eyes track the pointer.
  useEffect(() => {
    if (reduce || !follow || look) return;
    const onMove = (e: PointerEvent) => {
      const r = root.current?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.max(1, Math.hypot(dx, dy));
      const k = Math.min(1, d / 260);
      setGaze({ x: (dx / d) * k, y: (dy / d) * k });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduce, follow, look]);

  const g = look ?? (mood === 'thinking' ? { x: 0.7, y: -0.8 } : gaze);

  return (
    <svg
      ref={root}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      data-mood={mood}
      aria-label={`Nova, ${mood === 'speaking' ? 'talking' : mood === 'thinking' ? 'thinking' : mood === 'alert' ? 'flagging something' : 'listening'}`}
      className={clsx('nova-mascot overflow-visible', !reduce && 'nova-breathe', mood === 'thinking' && 'nova-tilt', className)}
    >
      <defs>
        <clipPath id={clip}>
          <rect x="22" y="14" width="76" height="62" rx="14" />
        </clipPath>
      </defs>

      {/* the emitter and its light */}
      <path d="M38 106 L26 60 H94 L82 106 Z" fill="var(--color-nova)" opacity="0.12" />
      <ellipse cx="60" cy="106" rx="30" ry="7" fill="var(--color-nova-glass)" />
      <ellipse cx="60" cy="104.5" rx="20" ry="3.4" fill="var(--color-nova)" opacity="0.85" />

      {/* the projected terminal */}
      <g className="nova-flicker">
        <rect x="22" y="14" width="76" height="62" rx="14" fill="var(--color-nova)" fillOpacity="0.14" />
        <g clipPath={`url(#${clip})`} stroke="var(--color-nova-shade)" strokeWidth="1.1" opacity="0.5">
          {SCAN_LINES.map((y) => (
            <path key={y} d={`M20 ${y} H100`} />
          ))}
        </g>
        <path d="M22 45 H98 M47 14 V76 M73 14 V76" stroke="var(--color-nova-ink)" strokeWidth="0.8" opacity="0.35" />
        <rect className="nova-only-alert" x="22" y="14" width="76" height="62" rx="14" fill="var(--color-nova-alert-tint)" />
        <rect x="22" y="14" width="76" height="62" rx="14" fill="none" stroke="var(--color-nova-ink)" strokeWidth="2.2" />

        {/* worried brows, only when something needs the founder */}
        <g className="nova-only-alert" stroke="var(--color-nova-alert)" strokeWidth="2.4" strokeLinecap="round">
          <path d="M36 27 L47 22.5" />
          <path d="M84 27 L73 22.5" />
        </g>

        {/* eyes */}
        <g style={{ transform: `translate(${g.x * 3.2}px, ${g.y * 2.6}px)`, transition: reduce ? undefined : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' }}>
          <g className="nova-no-alert">
            <rect className="nova-blink" x="38" y="29" width="10" height="13" rx="4" fill="var(--color-nova-ink)" />
            <rect className="nova-blink" x="72" y="29" width="10" height="13" rx="4" fill="var(--color-nova-ink)" />
          </g>
          <g className="nova-only-alert">
            <rect x="38" y="31" width="10" height="9" rx="4" fill="var(--color-nova-ink)" />
            <rect x="72" y="31" width="10" height="9" rx="4" fill="var(--color-nova-ink)" />
          </g>
        </g>

        {/* the mouth is a chart */}
        <g className="nova-only-idle">
          <polyline points="36,63 44,61 50,63 58,57 66,58 74,52 82,53" fill="none" stroke="var(--color-nova-up)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="82" cy="53" r="2.4" fill="var(--color-nova-up)" />
        </g>
        <g className="nova-only-think">
          {[50, 60, 70].map((x) => (
            <circle key={x} className="nova-dot" cx={x} cy="59" r="2.6" fill="var(--color-nova-ink)" />
          ))}
        </g>
        <g className="nova-only-speak">
          {EQ.map((x) => (
            <rect key={x} className="nova-eq" x={x} y="52" width="4.5" height="13" rx="2" fill="var(--color-nova-ink)" />
          ))}
        </g>
        <g className="nova-only-alert">
          <polyline points="36,52 44,53 50,52 58,54 64,53 70,62 76,66 82,68" fill="none" stroke="var(--color-nova-alert)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
          <circle className="nova-pulse" cx="82" cy="68" r="2.8" fill="var(--color-nova-alert)" />
        </g>
      </g>
    </svg>
  );
}
