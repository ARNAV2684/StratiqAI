'use client';
/**
 * The Decision Lab's two pictures (the redesign, step 5): how many of the next 24 months the money covers, right
 * now and with the what-if, and how each change moves that. Both draw the months the engine worked out; nothing is
 * worked out here but where a block or a bar goes (rule 6).
 */
import { clsx } from '@stratiq/ui/nova/kit';
import type { WhatIfBar } from '@/lib/what-if/trial';
import { Viz } from './viz';

const MONTHS = Array.from({ length: 24 }, (_, i) => i);

/**
 * `months`: null when the money lasts past the 24 months we forecast. `trial`: null while there is no answer, and
 * then only "Right now" is drawn.
 */
export function MonthRace({
  now,
  trial,
}: {
  now: { months: number | null; text: string };
  trial: { months: number | null; text: string } | null;
}) {
  const before = now.months ?? 24;
  const after = trial?.months ?? 24;
  return (
    <div className="race">
      <div>
        <span>Right now</span>
        <div className="tr" aria-hidden="true">
          {MONTHS.map((m) => (
            <i key={m} className={m < before ? 'on' : undefined} />
          ))}
        </div>
        <b className="num">{now.text}</b>
      </div>
      {trial && (
        <div>
          <span>With this</span>
          <div className="tr new" aria-hidden="true">
            {MONTHS.map((m) => (
              <i
                key={m}
                className={clsx(m < after && (m < before ? 'on' : 'won'), m >= after && m < before && 'lost')}
              />
            ))}
          </div>
          <b className="num">{trial.text}</b>
        </div>
      )}
    </div>
  );
}

/** Months of money, one change at a time: today, each change's push up or down, and where the what-if lands. */
export function MonthsFall({ bars, label }: { bars: WhatIfBar[]; label: string }) {
  const top = Math.max(1440, ...bars.flatMap((b) => [b.from, b.to]));
  return (
    <Viz h={220} className="grow" label={label}>
      {({ w, h }) => {
        const [T, B] = [26, 26];
        const y = (v: number) => h - B - (v / top) * (h - T - B);
        const col = w / bars.length;
        const bar = Math.min(64, col * 0.62);
        return (
          <>
            <line className="v-ghost" x1={0} x2={w} y1={y(1200)} y2={y(1200)} />
            {bars.map((b, i) => {
              const x = i * col + (col - bar) / 2;
              const high = y(Math.max(b.from, b.to));
              return (
                <g key={`${b.label}-${i}`}>
                  <rect
                    className={
                      b.kind === 'down' ? 'br-up' : b.kind === 'total' && i === 0 ? 'br-tot' : 'br-down'
                    }
                    x={x}
                    y={high}
                    width={bar}
                    height={Math.max(3, y(Math.min(b.from, b.to)) - high)}
                    rx={7}
                  />
                  {i < bars.length - 1 && (
                    <line className="v-grid" x1={x + bar} x2={x + col} y1={y(b.to)} y2={y(b.to)} />
                  )}
                  <text className="hi num halo" x={x + bar / 2} y={high - 8} textAnchor="middle">
                    {b.text}
                  </text>
                  <text x={x + bar / 2} y={h - 6} textAnchor="middle">
                    {b.label}
                  </text>
                </g>
              );
            })}
            <line className="v-axis" x1={0} x2={w} y1={h - B} y2={h - B} />
          </>
        );
      }}
    </Viz>
  );
}
