'use client';
/**
 * The race to break-even (the Visual Lab): how much of money out money in pays for, so far and on each case, against
 * the line where it pays for all of it. The shares are the engine's; this draws them (rule 6).
 */
import { useId } from 'react';
import { monthLong, monthShort } from '@stratiq/ui/nova';
import type { RaceView } from '@/lib/visuals/visuals';
import { Viz, points } from '../viz';

const pct = (bp: number) => `${Math.round(bp / 100)}%`;
const ALL = 10_000;

export function BreakEvenRace({ race }: { race: RaceView }) {
  const clip = useId();
  const { months, past, cases, out, even } = race;
  const n = months.length;
  const now = past.length - 1;
  // The past and the base case fit, up to 200%; a case that shoots off leaves through the edge.
  const seen = [...past, ...cases.base];
  const hi = Math.max(13_000, Math.min(Math.ceil(Math.max(...seen) / 1_000) * 1_000, 20_000) + 1_000);
  const step = hi > 16_000 ? 5_000 : 2_000;
  const lo = Math.max(0, Math.floor((Math.min(...seen) - 500) / step) * step);
  const ticks = Array.from({ length: Math.ceil((hi - lo) / step) }, (_, i) => lo + i * step);
  const end = cases.base.at(-1)!;
  // The base case's own crossing, or the best case's when the base never gets there.
  const crossCase = even.base === null ? 'best' : 'base';
  const crossing = even[crossCase];
  return (
    <Viz
      h={320}
      label={`Money in paid for ${pct(past[now]!)} of money out in ${monthLong(months[now])}. On the base case it reaches ${pct(end)} by ${monthLong(months.at(-1))}.${out === null ? '' : ` Cash runs out in ${monthLong(months[past.length + out])}.`}`}
    >
      {({ w, h, tip }) => {
        const [L, R, T, B] = [52, 14, 24, 26];
        const x = (i: number) => L + (i / (n - 1)) * (w - L - R);
        const held = (v: number) => Math.max(lo, Math.min(hi, v));
        const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (h - T - B);
        const ahead = (v: number[]) =>
          points([[x(now), y(past[now]!)], ...v.map((c, i) => [x(past.length + i), y(c)] as const)]);
        const narrow = w < 520;
        const every = narrow ? 12 : 6;
        const dry = out === null ? null : { x: x(past.length + out), y: y(held(cases.base[out]!)) };
        const cross =
          crossing === null
            ? null
            : { x: x(past.length + crossing), y: y(held(cases[crossCase][crossing]!)) };
        return (
          <>
            <clipPath id={clip}>
              <rect x={L} y={T} width={w - L - R} height={h - T - B} />
            </clipPath>
            <rect className="rc-win" x={L} y={y(hi)} width={w - L - R} height={y(ALL) - y(hi)} />
            <rect className="rc-gap" x={L} y={y(ALL)} width={w - L - R} height={y(lo) - y(ALL)} />
            {ticks.map((v) => (
              <g key={v}>
                <line className={v === ALL ? 'rc-even' : 'v-grid'} x1={L} x2={w - R} y1={y(v)} y2={y(v)} />
                <text className="num" x={L - 8} y={y(v) + 4} textAnchor="end">
                  {pct(v)}
                </text>
              </g>
            ))}
            {months.map(
              (m, i) =>
                i % every === 0 && (
                  <text key={m} x={x(i)} y={h - 6} textAnchor={i === 0 ? 'start' : 'middle'}>
                    {monthShort(m)}
                  </text>
                ),
            )}
            <g clipPath={`url(#${clip})`}>
              <polyline className="v-ghost" points={ahead(cases.worst)} />
              <polyline className="v-ghost" points={ahead(cases.best)} />
              <polyline className="v-hist" points={points(past.map((v, i) => [x(i), y(v)]))} />
              <polyline className="v-line" points={ahead(cases.base)} />
            </g>
            <text className="halo hi" x={L + 8} y={y(ALL) - 8}>
              {w < 560 ? 'Break-even' : 'Break-even: money in pays for everything'}
            </text>
            <text className="halo" x={L + 8} y={y(lo) - 8}>
              Paid from the bank
            </text>
            <line className="v-cur" x1={x(now)} x2={x(now)} y1={T - 4} y2={h - B} />
            <text x={x(now)} y={T - 9} textAnchor="middle">
              Today
            </text>
            {cross && (
              <>
                <circle className="v-dot" cx={cross.x} cy={cross.y} r={5} />
                {!narrow && (
                  <text className="halo" x={cross.x + 9} y={cross.y + 16}>
                    {crossCase} case
                  </text>
                )}
              </>
            )}
            {dry && (
              <>
                <line className="rc-out" x1={dry.x} x2={dry.x} y1={dry.y} y2={h - B} />
                <circle className="v-dot rk" cx={dry.x} cy={dry.y} r={6} />
                <text
                  className="halo rk"
                  x={narrow ? w - R : dry.x + (dry.x > w - 170 ? -10 : 10)}
                  y={narrow ? y(ALL) - 24 : dry.y + 24}
                  textAnchor={narrow || dry.x > w - 170 ? 'end' : 'start'}
                >
                  Cash runs out at <tspan className="num">{pct(cases.base[out!]!)}</tspan>
                </text>
              </>
            )}
            <text
              className="halo hi num"
              x={w - R - 4}
              y={y(held(end)) + (end > ALL ? 40 : 20)}
              textAnchor="end"
            >
              {pct(end)}
            </text>
            <rect
              x={L}
              y={0}
              width={w - L - R}
              height={h}
              fill="transparent"
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                const at = Math.round(((e.clientX - box.left) / box.width) * (n - 1));
                const i = Math.max(0, Math.min(n - 1, at));
                const k = i - past.length;
                tip.show(
                  <>
                    <b>{monthLong(months[i])}</b>
                    <br />
                    {k < 0 ? (
                      <>Money in paid for {pct(past[i]!)}</>
                    ) : (
                      <>
                        Base case: {pct(cases.base[k]!)}
                        <br />
                        <span>
                          Worst {pct(cases.worst[k]!)}, best {pct(cases.best[k]!)}
                        </span>
                      </>
                    )}
                  </>,
                  e,
                );
              }}
              onPointerLeave={tip.hide}
            />
          </>
        );
      }}
    </Viz>
  );
}
