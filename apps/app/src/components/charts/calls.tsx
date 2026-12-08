'use client';
/**
 * Nova's cash calls against what happened (the redesign, step 5): a grey dot for what Nova said, a blue one for what
 * the bank then held, a row a call. It draws the saved figures as they are; the table beside it writes them out.
 */
import { cents, monthLong, monthShort } from '@stratiq/ui/nova';
import { Viz, niceStep } from './viz';

export interface Call {
  /** `YYYY-MM`: the month the call was made at the end of. */
  month: string;
  said: number;
  held: number;
}

const ROW = 38;

export function Calls({ calls, label }: { calls: Call[]; label: string }) {
  if (calls.length === 0) return null;
  const all = calls.flatMap((c) => [c.said, c.held]);
  const spread = Math.max(...all) - Math.min(...all);
  const step = niceStep(spread || Math.max(...all.map(Math.abs), 1));
  const low = Math.floor(Math.min(...all) / step) * step;
  const high = Math.max(Math.ceil(Math.max(...all) / step) * step, low + step);
  const ticks: number[] = [];
  for (let t = low; t <= high + step / 2; t += step) ticks.push(t);
  return (
    <Viz h={calls.length * ROW + 30} label={label}>
      {({ w, h, tip }) => {
        const [L, R, B] = [62, 22, 28];
        const x = (v: number) => L + ((v - low) / (high - low)) * (w - L - R);
        const row = (h - B) / calls.length;
        const every = Math.max(1, Math.ceil((ticks.length * 52) / Math.max(1, w - L)));
        return (
          <>
            {ticks.map((t, i) => (
              <g key={t}>
                <line className="v-grid" x1={x(t)} x2={x(t)} y1={0} y2={h - B} />
                {i % every === 0 && (
                  <text className="num" x={x(t)} y={h - 7} textAnchor="middle">
                    {cents(t, { compact: true })}
                  </text>
                )}
              </g>
            ))}
            {calls.map((c, i) => {
              const y = i * row + row / 2;
              return (
                <g
                  key={c.month}
                  {...tip.on(
                    <>
                      <b>Called at the end of {monthLong(c.month)}</b>
                      <br />
                      Nova said {cents(c.said)}
                      <br />
                      The bank held {cents(c.held)}
                    </>,
                  )}
                >
                  <rect x={0} y={y - row / 2} width={w} height={row} fill="transparent" />
                  <text x={0} y={y + 4}>
                    {monthShort(c.month)}
                  </text>
                  <line className="v-said" x1={x(c.said)} x2={x(c.held)} y1={y} y2={y} />
                  <circle className="v-said" cx={x(c.said)} cy={y} r={7} />
                  <circle className="v-end" cx={x(c.held)} cy={y} r={7} />
                </g>
              );
            })}
          </>
        );
      }}
    </Viz>
  );
}
