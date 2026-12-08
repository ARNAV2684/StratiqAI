'use client';
/**
 * Customer layers (the Visual Lab): MRR stacked by the month each customer joined. A layer that thins is customers
 * leaving or paying less. The engine grouped the saved rows; this stacks them up (rule 6).
 */
import { cents, monthShort } from '@stratiq/ui/nova';
import type { LayersView } from '@/lib/visuals/visuals';
import { Viz, niceStep, points } from '../viz';

/** Each layer's bottom and top edge, month by month: where to draw it. */
function stack(layers: LayersView['layers'], months: number): { bottom: number[]; top: number[] }[] {
  const out: { bottom: number[]; top: number[] }[] = [];
  let bottom = Array.from({ length: months }, () => 0);
  for (const layer of layers) {
    const top = bottom.map((b, i) => b + layer.mrr[i]!);
    out.push({ bottom, top });
    bottom = top;
  }
  return out;
}

const LABEL = 13;

/** Which layers have room for a name at the right: each clear of the last one named, from the top down. */
function named(middles: number[], thick: number[]): Set<number> {
  const out = new Set<number>();
  let last = -Infinity;
  for (let k = middles.length - 1; k >= 0; k -= 1) {
    if (thick[k]! < LABEL - 2 || middles[k]! - last < LABEL) continue;
    out.add(k);
    last = middles[k]!;
  }
  return out;
}

export function CustomerLayers({ view }: { view: LayersView }) {
  const { months, layers, mrr } = view;
  const n = months.length;
  const edges = stack(layers, n);
  const most = Math.max(...edges.at(-1)!.top, 1);
  const step = niceStep(most);
  const ticks = Array.from({ length: Math.floor((most * 1.06) / step) + 1 }, (_, i) => i * step);
  return (
    <Viz
      h={320}
      label={`MRR by the month customers joined, reaching ${cents(mrr)}. ${layers.map((l) => `${l.title}: ${cents(l.now)}`).join('. ')}.`}
    >
      {({ w, h, tip }) => {
        const narrow = w < 520;
        const [L, R, T, B] = [50, narrow ? 14 : 130, 26, 24];
        const x = (i: number) => L + (i / (n - 1)) * (w - L - R);
        const y = (v: number) => T + (1 - v / (most * 1.06)) * (h - T - B);
        const every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor((w - L - R) / 62))));
        const ends = edges.map((e) => [y(e.top[n - 1]!), y(e.bottom[n - 1]!)] as const);
        const labels = named(
          ends.map(([a, b]) => (a + b) / 2),
          ends.map(([a, b]) => b - a),
        );
        return (
          <>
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
                  <text key={m} x={x(i)} y={h - 6} textAnchor="middle">
                    {monthShort(m)}
                  </text>
                ),
            )}
            {layers.map((l, k) => {
              const { bottom, top } = edges[k]!;
              const faded = Math.round((k / Math.max(1, layers.length - 1)) * 100);
              const [over, below] = ends[k]!;
              return (
                <g key={l.joined}>
                  <polygon
                    className="ch-layer"
                    points={points([
                      ...top.map((v, i) => [x(i), y(v)] as const),
                      ...bottom.map((v, i) => [x(i), y(v)] as const).reverse(),
                    ])}
                    style={{ fill: `color-mix(in oklab, var(--royal) ${100 - faded}%, var(--ice))` }}
                    {...tip.on(
                      <>
                        <b>{l.title}</b>
                        <br />
                        {l.customers}, {cents(l.now)} a month now
                        <br />
                        <span>{l.names}</span>
                        <br />
                        <span>{l.stayed}</span>
                      </>,
                    )}
                  />
                  {!narrow && labels.has(k) && (
                    <text className="hi" x={w - R + 10} y={(over + below) / 2 + 4}>
                      {monthShort(l.joined)} ·{' '}
                      <tspan className="num">{cents(l.now, { compact: true })}</tspan>
                    </text>
                  )}
                </g>
              );
            })}
            <text className="halo hi" x={x(n - 1)} y={y(edges.at(-1)!.top[n - 1]!) - 10} textAnchor="end">
              <tspan className="num">{cents(mrr)}</tspan> MRR
            </text>
          </>
        );
      }}
    </Viz>
  );
}
