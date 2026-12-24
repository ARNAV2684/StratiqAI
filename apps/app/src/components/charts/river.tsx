'use client';
/**
 * The river of money (the redesign, step 4): where a month's spending came from, and who it went to. The ribbons
 * are as wide as the saved figures; "everyone else" is what's left of the total, drawn without a number.
 */
import type { ReactNode } from 'react';
import { cents } from '@stratiq/ui/nova';
import { drawn, type Slice } from './charts';
import { Viz, type Tip } from './viz';

const FILL = [
  'var(--chart-white)',
  '#7fd4ff',
  '#5c8dff',
  '#a4d8ff',
  '#8aa6ff',
  '#b7c2dd',
  '#8d9cc9',
  '#6f7fae',
];

export interface Spring {
  name: string;
  cents: number;
  kind: 'in' | 'bank' | 'spent';
}
const SPRING = { in: '#7fd4ff', bank: '#ff8d99', spent: 'var(--chart-white)' } as const;

/** How far apart the names at the right must be. */
const LINE = 23;

function Ribbon({
  from: [xa, ya],
  to: [xb, yb],
  size,
  fill,
  tip,
  children,
}: {
  from: [number, number];
  to: [number, number];
  size: number;
  fill: string;
  tip: Tip;
  children: ReactNode;
}) {
  const c = (xa + xb) / 2;
  return (
    <path
      className="rib"
      fill={fill}
      d={`M${xa},${ya} C${c},${ya} ${c},${yb} ${xb},${yb} L${xb},${yb + size} C${c},${yb + size} ${c},${ya + size} ${xa},${ya + size} Z`}
      {...tip.on(children)}
    />
  );
}

export function River({
  from,
  to,
  total,
  label,
}: {
  from: Spring[];
  to: Slice[];
  total: number;
  label: string;
}) {
  const ends = drawn(to, total);
  return (
    <Viz h={Math.max(340, ends.length * 50)} className="river" label={label}>
      {({ w, h, tip }) => {
        const [T, B, gap, bar] = [16, 12, 13, 9];
        const narrow = w < 560;
        const x0 = narrow ? 88 : Math.min(150, w * 0.18);
        const right = narrow ? 146 : Math.max(200, Math.min(270, w * 0.28));
        const xm = x0 + (w - x0 - right) * 0.36;
        const x1 = w - right;
        const inner = h - T - B;
        let whole = 0;
        for (const e of ends) whole += e.size;
        let source = 0;
        for (const s of from) source += s.cents;
        const k = Math.max(0, inner - gap * (ends.length - 1)) / (whole || 1);
        const thickness = whole * k;
        const middle = T + (inner - thickness) / 2;
        const perSource = thickness / (source || 1);
        const apart = from.length > 1 ? 40 : 0;

        let [leftY, joinY] = [middle - (apart * (from.length - 1)) / 2, middle];
        const springs = from.map((s) => {
          const size = s.cents * perSource;
          const at = { s, size, y: leftY, join: joinY };
          leftY += size + apart;
          joinY += size;
          return at;
        });
        let [splitY, endY] = [middle, T];
        const mouths = ends.map(({ slice, size }, i) => {
          const at = { slice, size: size * k, split: splitY, y: endY, fill: FILL[i % FILL.length]!, name: 0 };
          splitY += at.size;
          endY += at.size + gap;
          return at;
        });
        // The names, pushed apart so two thin ribbons' names never touch, then kept inside the picture.
        mouths.forEach((m, i) => {
          m.name = Math.max(m.y + m.size / 2, (mouths[i - 1]?.name ?? -LINE) + LINE);
        });
        for (let i = mouths.length - 1, limit = h - B; i >= 0; i--, limit -= LINE)
          mouths[i]!.name = Math.min(mouths[i]!.name, limit);
        const fits = Math.floor((right - (narrow ? 74 : 104)) / 7.2);

        return (
          <>
            {springs.map(({ s, size, y, join }) => (
              <g key={s.name}>
                <Ribbon from={[x0 + bar, y]} to={[xm, join]} size={size} fill={SPRING[s.kind]} tip={tip}>
                  <b>{s.name}</b>
                  <br />
                  {cents(s.cents)}
                </Ribbon>
                <rect x={x0} y={y} width={bar} height={Math.max(2, size)} rx={4} fill={SPRING[s.kind]} />
                <text x={x0 - 12} y={y + size / 2 - 3} textAnchor="end">
                  {s.name}
                </text>
                <text className="hi num" x={x0 - 12} y={y + size / 2 + 16} textAnchor="end">
                  {cents(s.cents)}
                </text>
              </g>
            ))}
            {mouths.map((m, i) => {
              const { name, cents: amount } = m.slice;
              return (
                <g key={`${name}-${i}`}>
                  <Ribbon from={[xm + bar, m.split]} to={[x1, m.y]} size={m.size} fill={m.fill} tip={tip}>
                    <b>{name}</b>
                    {amount !== null && (
                      <>
                        <br />
                        {cents(amount)}
                      </>
                    )}
                  </Ribbon>
                  <rect x={x1} y={m.y} width={bar} height={Math.max(2, m.size)} rx={3} fill={m.fill} />
                  <text x={x1 + (narrow ? 14 : 20)} y={m.name + 4}>
                    {name.length > fits ? `${name.slice(0, Math.max(4, fits - 1)).trimEnd()}…` : name}
                  </text>
                  {amount !== null && (
                    <text className="hi num" x={w} y={m.name + 4} textAnchor="end">
                      {cents(amount)}
                    </text>
                  )}
                </g>
              );
            })}
            <rect x={xm} y={middle} width={bar} height={thickness} rx={4} fill="var(--chart-white)" />
          </>
        );
      }}
    </Viz>
  );
}
