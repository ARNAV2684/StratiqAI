'use client';
/** Every customer as a bubble, as big as what they pay each month (the redesign, step 4). */
import { useMemo, type SVGProps } from 'react';
import { cents } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { Viz } from './viz';

export interface Bubble {
  key: string;
  name: string;
  /** The saved MRR. */
  cents: number;
  /** "Customer since March 2026". */
  since: string;
  faded: boolean;
}

/** The biggest payers in royal blue, the next in ice, the rest in grey blue: by the price they pay. */
const FILL = ['#1d55ff', '#7fd4ff', '#8d9cc9'];

interface Placed {
  x: number;
  y: number;
  r: number;
}

/** Each bubble as close to the middle as it fits, in order; null when they don't all fit at this size. */
function pack(sizes: number[], w: number, h: number, f: number): Placed[] | null {
  const put: Placed[] = [];
  const wide = Math.min(2, Math.max(0.8, w / h));
  for (const size of sizes) {
    const r = Math.sqrt(size) * f;
    let spot: Placed | null = null;
    for (let t = 0; t < 4000 && !spot; t++) {
      const x = Math.cos(t * 0.31) * t * 0.17 * wide;
      const y = Math.sin(t * 0.31) * t * 0.17;
      if (put.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r + 4)) spot = { x, y, r };
    }
    if (!spot || Math.abs(spot.x) + r > w / 2 - 2 || Math.abs(spot.y) + r > h / 2 - 2) return null;
    put.push(spot);
  }
  return put;
}

/** The bubbles as big as they can be and still all fit the box. */
export function fitBubbles(values: number[], w: number, h: number): Placed[] {
  const biggest = Math.max(...values, 1);
  // Sizes from 0 to 1, so the search is the same for a $10 plan and a $10,000 one.
  const sizes = values.map((v) => Math.max(v / biggest, 0.02));
  for (let f = Math.min(w, h) * 0.4; f > 3; f *= 0.93) {
    const put = pack(sizes, w, h, f);
    if (put) return put;
  }
  return [];
}

function Drawing({
  bubbles,
  w,
  h,
  on,
}: {
  bubbles: Bubble[];
  w: number;
  h: number;
  on: (b: Bubble) => SVGProps<SVGGElement>;
}) {
  const values = bubbles.map((b) => b.cents).join();
  const placed = useMemo(() => fitBubbles(values.split(',').map(Number), w, h), [values, w, h]);
  const prices = [...new Set(bubbles.map((b) => b.cents))].sort((a, b) => b - a);
  return placed.map((p, i) => {
    const b = bubbles[i]!;
    const tier = Math.min(2, Math.floor((prices.indexOf(b.cents) / prices.length) * 3));
    const word = b.name.split(' ')[0]!;
    return (
      <g
        key={b.key}
        className={clsx('bub', tier > 0 && 'lt', b.faded && 'off')}
        transform={`translate(${(w / 2 + p.x).toFixed(1)} ${(h / 2 + p.y).toFixed(1)})`}
        {...on(b)}
      >
        <circle r={p.r} fill={FILL[tier]} fillOpacity={0.9} />
        <ellipse
          cx={-p.r * 0.3}
          cy={-p.r * 0.42}
          rx={p.r * 0.36}
          ry={p.r * 0.2}
          fill="#ffffff"
          opacity={0.26}
          transform="rotate(-30)"
        />
        {p.r > 22 && word.length * 6.6 < p.r * 1.85 && (
          <text y={4} textAnchor="middle">
            {word}
          </text>
        )}
      </g>
    );
  });
}

export function Bubbles({ bubbles, label }: { bubbles: Bubble[]; label: string }) {
  return (
    <Viz h={380} label={label}>
      {({ w, h, tip }) => (
        <Drawing
          bubbles={bubbles}
          w={w}
          h={h}
          on={(b) =>
            tip.on(
              <>
                <b>{b.name}</b>
                <br />
                {cents(b.cents)} a month
                <br />
                <span>{b.since}</span>
              </>,
            )
          }
        />
      )}
    </Viz>
  );
}
