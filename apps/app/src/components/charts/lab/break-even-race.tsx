'use client';
/**
 * The race to break-even (the Visual Lab): how much of money out money in pays for, so far and on each case, against
 * the line where it pays for all of it. The shares are the engine's; this draws them (rule 6), where
 * `race-layout.ts` puts them.
 */
import { useId } from 'react';
import { monthLong, monthShort } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import type { RaceView } from '@/lib/visuals/visuals';
import { Viz, points } from '../viz';
import { ALL, PAD, pct, raceLayout, raceSpoken } from './race-layout';

export function BreakEvenRace({ race }: { race: RaceView }) {
  const clip = useId();
  const { months, past, cases } = race;
  const n = months.length;
  const now = past.length - 1;
  return (
    <Viz h={320} label={raceSpoken(race)}>
      {({ w, h, tip }) => {
        const { x, y, hi, lo, ticks, dots, cross, labels } = raceLayout(race, w, h);
        const { l: L, r: R, t: T, b: B } = PAD;
        const ahead = (v: number[]) =>
          points([[x(now), y(past[now]!)], ...v.map((c, i) => [x(past.length + i), y(c)] as const)]);
        const every = w < 520 ? 12 : 6;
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
            <line className="v-cur" x1={x(now)} x2={x(now)} y1={T - 4} y2={h - B} />
            {cross && <circle className="v-dot" cx={cross.x} cy={cross.y} r={5} />}
            {dots.map((d) => (
              <g key={d.id}>
                <line className="rc-out" x1={d.x} x2={d.x} y1={d.y} y2={h - B} />
                <circle className="v-dot rk" cx={d.x} cy={d.y} r={6} />
              </g>
            ))}
            {labels.map((t) => (
              <text key={t.text} className={clsx('halo num', t.tone)} x={t.x} y={t.y} textAnchor={t.anchor}>
                {t.text}
              </text>
            ))}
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
