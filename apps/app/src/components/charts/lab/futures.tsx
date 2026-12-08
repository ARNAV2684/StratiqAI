'use client';
/**
 * A thousand futures (the Visual Lab): where cash could go, and how often each month is the one it runs out. The
 * engine worked the futures out; this draws them, and the sums are positions only (rule 6).
 */
import { useId } from 'react';
import { cents, count, monthLong, monthShort } from '@stratiq/ui/nova';
import type { FuturesView } from '@/lib/visuals/visuals';
import { Viz, niceStep, points } from '../viz';

const [L, R] = [56, 12];
type Futures = FuturesView['futures'];

export function FuturesChart({ futures, cash }: { futures: Futures; cash: number }) {
  const clip = useId();
  const { months, threads } = futures;
  const n = months.length;
  // The middle half fits, and the rest leaves through the edges: the luckiest futures would flatten the picture.
  const step = niceStep(Math.max(cash * 1.3, Math.min(Math.max(...months.map((m) => m.p75)), cash * 4)));
  const top = step * 4;
  const low = Math.min(...months.map((m) => m.p25));
  const under = low >= 0 && futures.runOut === 0 ? 0 : low < -step ? -step * 2 : -step;
  const ticks = Array.from({ length: Math.round((top - under) / step) + 1 }, (_, i) => under + i * step);
  const end = months.at(-1)!;
  return (
    <Viz
      h={300}
      label={`Cash over the next ${n} months in ${count(futures.count)} replays. By ${monthLong(end.month)}, the middle one holds ${cents(end.p50)}, and half of them are between ${cents(end.p25)} and ${cents(end.p75)}.`}
    >
      {({ w, h, tip }) => {
        const [T, B] = [14, 24];
        const x = (i: number) => L + ((i + 1) / n) * (w - L - R);
        const y = (v: number) => T + (1 - (v - under) / (top - under)) * (h - T - B);
        const line = (v: readonly number[]) => [
          [L, y(cash)] as const,
          ...v.map((c, i) => [x(i), y(c)] as const),
        ];
        const between = (a: 'p10' | 'p25', b: 'p90' | 'p75') =>
          points([...line(months.map((m) => m[a])), ...line(months.map((m) => m[b])).reverse()]);
        const every = w < 520 ? 6 : 4;
        return (
          <>
            <clipPath id={clip}>
              <rect x={L} y={T} width={w - L - R} height={h - T - B} />
            </clipPath>
            {under < 0 && (
              <rect className="v-under" x={L} y={y(0)} width={w - L - R} height={y(under) - y(0)} />
            )}
            {ticks.map((v) => (
              <g key={v}>
                <line className={v === 0 ? 'v-axis' : 'v-grid'} x1={L} x2={w - R} y1={y(v)} y2={y(v)} />
                <text className="num" x={L - 8} y={y(v) + 4} textAnchor="end">
                  {cents(v, { compact: true })}
                </text>
              </g>
            ))}
            {months.map(
              (m, i) =>
                i % every === 0 && (
                  <text key={m.month} x={x(i)} y={h - 6} textAnchor="middle">
                    {monthShort(m.month)}
                  </text>
                ),
            )}
            <g clipPath={`url(#${clip})`}>
              {threads.map((t, i) => (
                <polyline key={i} className="vf-thread" points={points(line(t))} />
              ))}
              <polygon className="vf-b1" points={between('p10', 'p90')} />
              <polygon className="vf-b2" points={between('p25', 'p75')} />
              <polyline className="v-line" points={points(line(months.map((m) => m.p50)))} />
            </g>
            <circle className="v-dot" cx={L} cy={y(cash)} r={5} />
            <text className="halo hi" x={L + 10} y={y(cash) - 12}>
              Today <tspan className="num">{cents(cash, { compact: true })}</tspan>
            </text>
            <rect
              x={L}
              y={0}
              width={w - L - R}
              height={h}
              fill="transparent"
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                const at = Math.round(((e.clientX - box.left) / box.width) * n - 1);
                const m = months[Math.max(0, Math.min(n - 1, at))]!;
                tip.show(
                  <>
                    <b>{monthLong(m.month)}</b>
                    <br />
                    Middle future: {cents(m.p50)}
                    <br />
                    <span>
                      Half of them between {cents(m.p25, { compact: true })} and{' '}
                      {cents(m.p75, { compact: true })}
                    </span>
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

/** How many of the futures run out in each month, and how many last all 24. */
export function RunOutBars({ futures }: { futures: Futures }) {
  const bars = [
    ...futures.months.map((m) => ({
      key: m.month,
      n: m.runOut,
      kind: m.month === futures.mostOften ? 'vf-mode' : 'vf-bin',
      title: `Runs out in ${monthLong(m.month)}`,
    })),
    { key: 'lasts', n: futures.last, kind: 'vf-never', title: 'Lasts all 24 months' },
  ];
  const most = Math.max(...bars.map((b) => b.n));
  return (
    <Viz
      h={150}
      className="mt-2xs"
      label={`${count(futures.runOut)} of ${count(futures.count)} replays run out of cash; ${count(futures.last)} last all 24 months.${futures.mostOften ? ` The most common month to run out is ${monthLong(futures.mostOften)}.` : ''}`}
    >
      {({ w, h, tip }) => {
        const [T, B] = [22, 22];
        const slot = (w - L - R) / bars.length;
        const x = (i: number) => L + (i + 0.5) * slot;
        const wide = Math.max(4, slot * 0.7);
        const tall = (n: number) => (n === 0 ? 0 : Math.max(3, (n / most) * (h - T - B)));
        const mode = bars.findIndex((b) => b.kind === 'vf-mode');
        return (
          <>
            {bars.map((b, i) => (
              <g
                key={b.key}
                {...tip.on(
                  <>
                    <b>{b.title}</b>
                    <br />
                    {count(b.n)} of {count(futures.count)} futures
                  </>,
                )}
              >
                <rect
                  className={b.kind}
                  x={x(i) - wide / 2}
                  y={h - B - tall(b.n)}
                  width={wide}
                  height={tall(b.n)}
                  rx={Math.min(3, wide / 2)}
                />
                <rect x={x(i) - slot / 2} y={T} width={slot} height={h - T - B} fill="transparent" />
              </g>
            ))}
            <line className="v-axis" x1={L} x2={w - R} y1={h - B} y2={h - B} />
            {futures.months.map(
              (m, i) =>
                i % (w < 520 ? 9 : 6) === 0 &&
                i < futures.months.length - 3 && (
                  <text key={m.month} x={x(i)} y={h - 6} textAnchor="middle">
                    {monthShort(m.month)}
                  </text>
                ),
            )}
            <text x={w} y={h - 6} textAnchor="end">
              Lasts
            </text>
            {futures.last > 0 && (
              <text
                className="hi num"
                x={x(bars.length - 1)}
                y={h - B - tall(futures.last) - 6}
                textAnchor="middle"
              >
                {count(futures.last)}
              </text>
            )}
            {mode >= 0 && (
              <text className="halo rk" x={x(mode)} y={h - B - tall(bars[mode]!.n) - 6} textAnchor="middle">
                Most often, <tspan className="num">{count(bars[mode]!.n)}</tspan>
              </text>
            )}
            <text x={0} y={T + 4}>
              How often
            </text>
            <text x={0} y={T + 19}>
              it runs out
            </text>
          </>
        );
      }}
    </Viz>
  );
}
