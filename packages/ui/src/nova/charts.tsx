'use client';
/**
 * Nova's charts (S2.2.2), ported from the Nova frontend with its look kept. They draw values handed to
 * them from a saved run; the only arithmetic here is drawing (scales, positions). Every figure a chart
 * writes is a run value, formatted (rule 6).
 */
import {
  Area,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
} from 'recharts';
import { motion, useReducedMotion } from 'framer-motion';
import clsx from 'clsx';
import { cents, monthShort } from './format';
import { Figures } from './figures';

const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };

/** A paper-coloured outline round chart words, so a line running under them never makes them hard to read. */
const HALO = { stroke: 'var(--color-paper-2)', strokeWidth: 4, paintOrder: 'stroke' as const };

/** How far apart the end labels' middles must be, and how far above the month labels the lowest one sits. */
const END_GAP = 15;
const END_FLOOR = 9;

/**
 * Where the Base, Best and Worst words go at the right edge (polish item 16): beside each line's last point,
 * pushed apart when two lines end close together, and kept above the month labels. Bottom first, so the
 * lowest word keeps its place and the others move up. Pure layout: pixels in, pixels out.
 */
export function spreadEndLabels(
  ys: { key: string; y: number }[],
  floor: number,
  gap = END_GAP,
): { key: string; y: number }[] {
  const out: { key: string; y: number }[] = [];
  for (const l of [...ys].sort((a, b) => b.y - a.y)) {
    const prev = out[out.length - 1];
    const y = Math.min(l.y, floor, prev ? prev.y - gap : Infinity);
    out.push({ key: l.key, y });
  }
  return out;
}

/**
 * "Today" at the top of its line (polish item 16): left of the line when there is room, so it stays clear of
 * "Cash out" (bottom) and "Lower confidence" (top right); right of it when today sits near the left edge.
 */
function TodayLabel({ at }: { at: string }) {
  const x = useXAxisScale();
  const plot = usePlotArea();
  const lineX = x?.(at);
  if (!plot || lineX === undefined) return null;
  const roomLeft = lineX - plot.x >= 48;
  return (
    <text
      data-slot="today-label"
      x={roomLeft ? lineX - 5 : lineX + 5}
      y={plot.y + 12}
      textAnchor={roomLeft ? 'end' : 'start'}
      dominantBaseline="middle"
      fontSize={12}
      fill="var(--color-muted)"
      {...HALO}
    >
      Today
    </text>
  );
}

/** The end labels, drawn inside the chart from its own scales. */
function EndLabels({
  at,
  values,
  selected,
}: {
  at: string;
  values: { key: Case; value: number }[];
  selected: Case;
}) {
  const x = useXAxisScale();
  const y = useYAxisScale();
  const plot = usePlotArea();
  if (!x || !y || !plot) return null;
  const left = (x(at) ?? plot.x + plot.width) + 6;
  const placed = spreadEndLabels(
    values.map((v) => ({ key: v.key, y: y(v.value) ?? plot.y + plot.height })),
    plot.y + plot.height - END_FLOOR,
  );
  return (
    <g data-slot="end-labels">
      {placed.map((p) => (
        <text
          key={p.key}
          x={left}
          y={p.y}
          dominantBaseline="middle"
          fontSize={12}
          fill={p.key === selected ? 'var(--color-ink)' : 'var(--color-muted)'}
          {...HALO}
        >
          {CASE_LABEL[p.key as Case]}
        </text>
      ))}
    </g>
  );
}

/** A small trend line: the shape of a series, no axes. */
export function Sparkline({
  data,
  color = 'var(--color-cool)',
  width = 96,
  height = 28,
}: {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * width,
    height - 2 - ((v - min) / (max - min || 1)) * (height - 4),
  ]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x!.toFixed(1)},${y!.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1]!;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={`${d} L${width},${height} L0,${height} Z`} fill={color} opacity={0.08} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.2} fill={color} />
    </svg>
  );
}

/** One point of a cash series: a month (`YYYY-MM`) and the cash at its end, in cents. */
export interface CashPoint {
  month: string;
  cents: number;
}

export type Case = 'base' | 'best' | 'worst';
export const CASE_LABEL: Record<Case, string> = { base: 'Base', best: 'Best', worst: 'Worst' };

/** One month of the runway chart. Forecast values are the run's, drawn no lower than zero (the bank is empty). */
export interface RunwayRow {
  label: string;
  hist?: number;
  base?: number;
  best?: number;
  worst?: number;
  custom?: number;
  /** The Best–Worst band: [Worst, Best] (S9.2.3). */
  band?: [number, number];
  /** A lower-confidence forecast month (months 13–24, `docs/engine/rules.md` §11). */
  lower?: boolean;
}

/** The chart's rows: history months, then forecast months. It only places saved figures; it never calculates. */
export function runwayRows({
  history,
  paths,
  custom,
  lowerFrom,
}: {
  history: CashPoint[];
  paths: Record<Case, CashPoint[]>;
  custom?: CashPoint[];
  lowerFrom?: string | null;
}): RunwayRow[] {
  const rows: RunwayRow[] = history.map((p) => ({ label: monthShort(p.month), hist: p.cents }));
  const last = history[history.length - 1];
  if (last && rows.length)
    Object.assign(rows[rows.length - 1]!, {
      base: last.cents,
      best: last.cents,
      worst: last.cents,
      band: [last.cents, last.cents],
    });
  const horizon = paths.base.length;
  for (let i = 0; i < horizon; i++) {
    const best = Math.max(paths.best[i]?.cents ?? 0, 0);
    const worst = Math.max(paths.worst[i]?.cents ?? 0, 0);
    const month = paths.base[i]!.month;
    rows.push({
      label: monthShort(month),
      base: Math.max(paths.base[i]!.cents, 0),
      best,
      worst,
      band: [worst, best],
      custom: custom?.[i] ? Math.max(custom[i]!.cents, 0) : undefined,
      ...(lowerFrom && month >= lowerFrom ? { lower: true } : {}),
    });
  }
  return rows;
}

/**
 * The hero chart: cash history flowing into the 24-month forecast. The chosen case argues in the
 * instrument blue; the other two stay quiet and dashed. Each case is labelled at its line end.
 * On Home (S9.2.3) it also shades the Best–Worst band and the lower-confidence months.
 */
export function RunwayChart({
  history,
  paths,
  selected,
  cashOut,
  dangerCents,
  height = 330,
  custom,
  band = false,
  lowerFrom = null,
}: {
  history: CashPoint[];
  paths: Record<Case, CashPoint[]>;
  selected: Case;
  /** The month cash reaches zero on the chosen case, from the run (null when it lasts the 24 months). */
  cashOut?: string | null;
  /** The "3 months of runway" line, in cents, from the run (S2.6.8). */
  dangerCents?: number | null;
  height?: number;
  /** A Custom what-if, drawn dashed (chart only, never saved). */
  custom?: CashPoint[];
  /** Shade the band between Best and Worst (S9.2.3, Home). */
  band?: boolean;
  /** The first lower-confidence forecast month ('YYYY-MM'), from the run (`lib/home/cash-chart.ts`): month 13, or
   * every month under 6 months of history. From it on the chart is shaded lighter (S9.2.3). */
  lowerFrom?: string | null;
}) {
  const rows = runwayRows({ history, paths, custom, lowerFrom });
  const horizon = paths.base.length;
  const lowerLabel = rows.find((r) => r.lower)?.label;
  const last = history[history.length - 1];
  const others = (['base', 'best', 'worst'] as Case[]).filter((k) => k !== selected);
  const endLabel = rows[rows.length - 1]?.label as string | undefined;
  const todayLabel = last ? monthShort(last.month) : undefined;
  const cashOutLabel = cashOut ? monthShort(cashOut) : null;

  return (
    <div
      style={{ height }}
      role="img"
      aria-label={`Cash in the bank: ${history.length} months of history, then the ${CASE_LABEL[selected].toLowerCase()} case for ${horizon} months.${cashOutLabel ? ` Cash runs out in ${cashOutLabel}.` : ''}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 20, right: 56, left: 4, bottom: 0 }}>
          <XAxis
            dataKey="label"
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-rule)' }}
            interval="preserveStartEnd"
            minTickGap={40}
            tickMargin={8}
          />
          <YAxis
            tickFormatter={(v) => cents(Number(v), { compact: true })}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={62}
          />
          <Tooltip
            cursor={{ stroke: 'var(--color-rule-2)' }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0]!.payload as Record<string, number>;
              const isHist = row.hist !== undefined && row[selected] === undefined;
              const v = isHist ? row.hist! : row[selected]!;
              return (
                <div className="rounded-card border border-rule-2 bg-paper-2 px-sm py-xs">
                  <div className="text-xs text-muted">
                    {label}, {isHist ? 'actual' : CASE_LABEL[selected].toLowerCase()}
                  </div>
                  <div className="num text-md text-ink">{cents(v)}</div>
                  <div className="text-xs text-ink-2">
                    {v <= 0
                      ? 'The bank account is empty here.'
                      : isHist
                        ? 'in the bank at month end'
                        : 'left in the bank, if this case holds'}
                  </div>
                </div>
              );
            }}
          />
          {todayLabel && <ReferenceLine x={todayLabel} stroke="var(--color-rule-2)" />}
          {todayLabel && <TodayLabel at={todayLabel} />}
          {lowerLabel && endLabel && (
            <ReferenceArea
              x1={lowerLabel}
              x2={endLabel}
              fill="var(--color-paper-3)"
              fillOpacity={0.7}
              ifOverflow="extendDomain"
              label={{
                value: 'Lower confidence',
                position: 'insideTopRight',
                fill: 'var(--color-muted)',
                fontSize: 12,
              }}
            />
          )}
          <ReferenceLine y={0} stroke="var(--color-rule-2)" />
          {dangerCents ? (
            <ReferenceLine
              y={dangerCents}
              stroke="var(--color-warn)"
              strokeDasharray="2 4"
              label={{
                value: '3 months of runway',
                position: 'insideTopLeft',
                fill: 'var(--color-muted)',
                fontSize: 12,
              }}
            />
          ) : null}
          <Area
            type="monotone"
            dataKey="hist"
            stroke="var(--color-ink-2)"
            strokeWidth={2}
            fill="var(--color-ink-2)"
            fillOpacity={0.06}
            isAnimationActive={false}
            connectNulls={false}
          />
          {band && (
            <Area
              type="monotone"
              dataKey="band"
              stroke="none"
              fill="var(--color-cool)"
              fillOpacity={0.12}
              isAnimationActive={false}
              activeDot={false}
            />
          )}
          {others.map((k) => (
            <Line
              key={k}
              type="monotone"
              dataKey={k}
              stroke="var(--color-muted)"
              strokeOpacity={0.6}
              strokeWidth={1.25}
              strokeDasharray="4 5"
              dot={false}
              isAnimationActive={false}
            />
          ))}
          {custom && (
            <Line
              type="monotone"
              dataKey="custom"
              stroke="var(--color-accent)"
              strokeWidth={1.75}
              strokeDasharray="6 4"
              dot={false}
              isAnimationActive={false}
            />
          )}
          <Area
            type="monotone"
            dataKey={selected}
            stroke="var(--color-cool)"
            strokeWidth={2}
            fill="var(--color-cool)"
            fillOpacity={0.08}
            dot={false}
            animationDuration={700}
          />
          {endLabel && (
            <EndLabels
              at={endLabel}
              selected={selected}
              values={(['base', 'best', 'worst'] as Case[]).flatMap((k) => {
                const v = rows[rows.length - 1]![k] as number | undefined;
                return v === undefined ? [] : [{ key: k, value: v }];
              })}
            />
          )}
          {cashOutLabel && (
            <ReferenceDot
              x={cashOutLabel}
              y={0}
              r={5}
              fill="var(--color-bad)"
              stroke="var(--color-paper-2)"
              strokeWidth={2}
              label={{
                value: `Cash out, ${cashOutLabel}`,
                position: 'top',
                fill: 'var(--color-ink-2)',
                fontSize: 12,
                ...HALO,
              }}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** A small two-year cash line, with an optional "what if" line against it. */
export function MiniProjection({
  base,
  alt,
  altLabel,
  height = 150,
}: {
  base: CashPoint[];
  alt?: CashPoint[];
  altLabel?: string;
  height?: number;
}) {
  const data = base.map((p, i) => ({
    label: monthShort(p.month),
    base: Math.max(p.cents, 0),
    alt: alt?.[i] ? Math.max(alt[i]!.cents, 0) : undefined,
  }));
  return (
    <div
      style={{ height }}
      role="img"
      aria-label={
        alt
          ? `Cash over two years, the base case against ${altLabel ?? 'the change'}`
          : 'Cash over the next two years on the base case'
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval={5} />
          <YAxis hide domain={[0, 'auto']} />
          <ReferenceLine y={0} stroke="var(--color-rule-2)" />
          <Tooltip
            cursor={{ stroke: 'var(--color-rule-2)' }}
            contentStyle={{
              background: 'var(--color-paper-2)',
              border: '1px solid var(--color-rule-2)',
              borderRadius: 10,
              fontSize: 13,
              color: 'var(--color-ink)',
            }}
            labelStyle={{ color: 'var(--color-muted)' }}
            formatter={(v, n) => [
              cents(Number(v), { compact: true }),
              n === 'base' ? 'Base case' : (altLabel ?? 'With change'),
            ]}
          />
          <Area
            type="monotone"
            dataKey="base"
            stroke={alt ? 'var(--color-muted)' : 'var(--color-cool)'}
            strokeDasharray={alt ? '4 4' : undefined}
            fill={alt ? 'transparent' : 'var(--color-cool)'}
            fillOpacity={0.08}
            strokeWidth={1.6}
            isAnimationActive={false}
          />
          {alt && (
            <Line
              type="monotone"
              dataKey="alt"
              stroke="var(--color-cool)"
              strokeWidth={2}
              dot={false}
              isAnimationActive
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** One bar of the runway waterfall, in months × 100, as the run gives it. */
export interface WaterfallBar {
  label: string;
  /** Where the bar starts and ends, months × 100. A total starts at 0. */
  from: number;
  to: number;
  kind: 'total' | 'up' | 'down';
  /** The figure written above the bar ("13.0" or "+1.2"), from the run. */
  text: string;
}

/** Runway waterfall: today's months of money, each change's push up or down, then where you land. */
export function RunwayWaterfall({ bars, caption }: { bars: WaterfallBar[]; caption: string }) {
  const reduce = useReducedMotion();
  const max = Math.max(1440, ...bars.map((b) => Math.max(b.from, b.to))) * 1.08;
  const H = 180;
  const y = (v: number) => H - (v / max) * H;
  const line12 = y(1200);
  return (
    <figure aria-label={caption}>
      <div className="relative" style={{ height: H + 48 }}>
        <div
          className="pointer-events-none absolute inset-x-0 z-raised border-t border-dashed border-rule-2"
          style={{ top: line12 }}
        >
          <span className="absolute -top-[10px] left-0 bg-paper-3 pr-2xs text-xs text-muted">
            12-month line
          </span>
        </div>
        <div className="absolute inset-0 flex items-stretch gap-xs">
          {bars.map((b, i) => {
            const top = y(Math.max(b.from, b.to));
            const h = Math.max((Math.abs(b.to - b.from) / max) * H, 2);
            return (
              <div key={b.label + i} className="relative min-w-0 flex-1">
                <span
                  className="num absolute inset-x-0 text-center text-sm text-ink"
                  style={{ top: top - 22 }}
                >
                  {b.text}
                </span>
                <motion.div
                  initial={reduce ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.45, delay: reduce ? 0 : i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className={clsx(
                    'absolute inset-x-[14%] origin-bottom rounded-t-[2px]',
                    b.kind === 'total' && i === 0 && 'bg-rule-2',
                    b.kind === 'total' && i > 0 && 'bg-cool',
                    b.kind === 'up' && 'border border-ok bg-ok-soft',
                    b.kind === 'down' && 'border border-bad bg-bad-soft',
                  )}
                  style={{ top, height: h }}
                />
                {i < bars.length - 1 && (
                  <span
                    className="absolute right-[-8px] w-[calc(14%+8px)] border-t border-rule-2"
                    style={{ top: y(b.to) }}
                  />
                )}
                <span
                  className="absolute inset-x-0 text-center text-xs leading-tight text-ink-2"
                  style={{ top: H + 8 }}
                >
                  <Figures text={b.label} />
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-2xs text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}
