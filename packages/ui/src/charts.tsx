'use client';

import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { formatMoney } from './format';
import { chartSeries, cssVar, tokens } from './tokens';
import type { CssVarName } from './tokens';
import { Num } from './privacy';
import { cx } from './cx';

/**
 * Charts (S2.4.3): our own small SVG components, no chart library.
 *
 * Charts DRAW finished series from a saved engine run. The only arithmetic here is turning a
 * value into a position on screen. They never add, average or project anything.
 *
 * Accessibility: each chart is an image with a label, followed by the same data as a table
 * for screen readers. Colour is never the only signal: lines differ by dash pattern and the
 * legend names every series.
 */

const W = 720;
const M = { left: 60, right: 16, top: 14, bottom: 30 };

type ValueFormatter = (value: number) => string;
const defaultFormat: ValueFormatter = (v) => formatMoney(v, { compact: true });

/** Round tick values that cover [min, max]. Exported for tests. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0];
  if (min === max) {
    const pad = Math.abs(min) || 1;
    min -= pad;
    max += pad;
  }
  const rawStep = (max - min) / Math.max(1, count - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const residual = rawStep / magnitude;
  const step = (residual > 5 ? 10 : residual > 2 ? 5 : residual > 1 ? 2 : 1) * magnitude;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
  return ticks;
}

interface Scale {
  x: (index: number) => number;
  y: (value: number) => number;
  ticks: number[];
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
}

function makeScale(count: number, values: number[], height: number, includeZero: boolean): Scale {
  const finite = values.filter(Number.isFinite);
  let min = finite.length ? Math.min(...finite) : 0;
  let max = finite.length ? Math.max(...finite) : 1;
  if (includeZero) {
    min = Math.min(min, 0);
    max = Math.max(max, 0);
  }
  const ticks = niceTicks(min, max);
  const lo = ticks[0] ?? min;
  const hi = ticks[ticks.length - 1] ?? max;
  const plotLeft = M.left;
  const plotRight = W - M.right;
  const plotTop = M.top;
  const plotBottom = height - M.bottom;
  const span = hi - lo || 1;
  return {
    x: (i) =>
      count <= 1 ? (plotLeft + plotRight) / 2 : plotLeft + (i / (count - 1)) * (plotRight - plotLeft),
    y: (v) => plotBottom - ((v - lo) / span) * (plotBottom - plotTop),
    ticks,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
  };
}

function linePath(values: number[], scale: Scale, offset = 0): string {
  return values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${scale.x(i + offset).toFixed(1)},${scale.y(v).toFixed(1)}`)
    .join(' ');
}

function Axes({ scale, labels, format }: { scale: Scale; labels: string[]; format: ValueFormatter }) {
  const every = Math.max(1, Math.ceil(labels.length / 8));
  return (
    <g aria-hidden="true">
      {scale.ticks.map((t) => (
        <g key={t}>
          <line
            x1={scale.plotLeft}
            x2={scale.plotRight}
            y1={scale.y(t)}
            y2={scale.y(t)}
            stroke={cssVar(tokens.chart.grid)}
            strokeWidth="1"
          />
          <text x={scale.plotLeft - 8} y={scale.y(t) + 4} textAnchor="end" className="sq-chart__tick">
            {format(t)}
          </text>
        </g>
      ))}
      {labels.map((label, i) =>
        i % every === 0 ? (
          <text
            key={`${label}-${i}`}
            x={scale.x(i)}
            y={scale.plotBottom + 18}
            textAnchor="middle"
            className="sq-chart__tick"
          >
            {label}
          </text>
        ) : null,
      )}
    </g>
  );
}

interface LegendItem {
  name: string;
  color: CssVarName;
  dashed?: boolean;
  band?: boolean;
}

function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="sq-chart__legend" aria-hidden="true">
      {items.map((item) => (
        <li key={item.name}>
          <span
            className={cx(
              'sq-chart__swatch',
              item.dashed && 'sq-chart__swatch--dashed',
              item.band && 'sq-chart__swatch--band',
            )}
            style={{ color: cssVar(item.color) }}
          />
          {item.name}
        </li>
      ))}
    </ul>
  );
}

function ChartFrame({
  label,
  height,
  children,
  legend,
  table,
  readout,
  className,
}: {
  label: string;
  height: number;
  children: ReactNode;
  legend?: LegendItem[];
  table: ReactNode;
  readout?: ReactNode;
  className?: string;
}) {
  return (
    <figure className={cx('sq-chart', className)}>
      <Num block>
        <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} className="sq-chart__svg">
          {children}
        </svg>
        {readout}
        <div className="sq-sr-only">{table}</div>
      </Num>
      {legend && legend.length > 0 ? <Legend items={legend} /> : null}
    </figure>
  );
}

function HoverZones({
  count,
  scale,
  onHover,
}: {
  count: number;
  scale: Scale;
  onHover: (i: number | null) => void;
}) {
  const step =
    count > 1 ? (scale.plotRight - scale.plotLeft) / (count - 1) : scale.plotRight - scale.plotLeft;
  return (
    <g onMouseLeave={() => onHover(null)}>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          x={scale.x(i) - step / 2}
          y={scale.plotTop}
          width={step}
          height={scale.plotBottom - scale.plotTop}
          fill="transparent"
          onMouseEnter={() => onHover(i)}
        />
      ))}
    </g>
  );
}

/* ---------------------------------------------------------------- Sparkline */

export interface SparklineProps {
  values: number[];
  /** What it shows: "MRR, last 12 months". */
  label: string;
  width?: number;
  height?: number;
  color?: CssVarName;
}

export function Sparkline({
  values,
  label,
  width = 120,
  height = 36,
  color = tokens.chart.series1,
}: SparklineProps) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const points = values
    .map((v, i) => {
      const x = pad + (i / (values.length - 1)) * (width - pad * 2);
      const y = height - pad - ((v - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const lastPoint = points.split(' ').pop()?.split(',') ?? ['0', '0'];
  return (
    <svg
      className="sq-sparkline"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
    >
      <polyline points={points} fill="none" stroke={cssVar(color)} strokeWidth="2" strokeLinejoin="round" />
      <circle cx={lastPoint[0]} cy={lastPoint[1]} r="2.5" fill={cssVar(color)} />
    </svg>
  );
}

/* ---------------------------------------------------------------- Line and area charts */

export interface ChartSeries {
  name: string;
  values: number[];
  color?: CssVarName;
  dashed?: boolean;
}

export interface LineChartProps {
  /** What the chart shows, in one sentence. Read by screen readers. */
  label: string;
  /** One label per point: "Oct 2026". */
  labels: string[];
  series: ChartSeries[];
  formatValue?: ValueFormatter;
  height?: number;
  /** Fill under the first series. */
  area?: boolean;
  /** Start the value axis at zero. Default true for area charts. */
  includeZero?: boolean;
  className?: string;
}

const DASH = '6 5';

export function LineChart({
  label,
  labels,
  series,
  formatValue = defaultFormat,
  height = 260,
  area = false,
  includeZero,
  className,
}: LineChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const scale = makeScale(
    labels.length,
    series.flatMap((s) => s.values),
    height,
    includeZero ?? area,
  );
  const colored = series.map((s, i) => ({
    ...s,
    color: s.color ?? chartSeries[i % chartSeries.length] ?? tokens.chart.series1,
    dashed: s.dashed ?? i % 2 === 1,
  }));
  const firstSeries = colored[0];
  return (
    <ChartFrame
      label={label}
      height={height}
      className={className}
      legend={
        colored.length > 1
          ? colored.map((s) => ({ name: s.name, color: s.color, dashed: s.dashed }))
          : undefined
      }
      readout={
        <p className="sq-chart__readout" aria-hidden="true">
          {hover === null
            ? ' '
            : `${labels[hover] ?? ''}: ${colored.map((s) => `${s.name} ${formatValue(s.values[hover] ?? Number.NaN)}`).join(' · ')}`}
        </p>
      }
      table={
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              {colored.map((s) => (
                <th key={s.name} scope="col">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {labels.map((l, i) => (
              <tr key={`${l}-${i}`}>
                <th scope="row">{l}</th>
                {colored.map((s) => (
                  <td key={s.name}>{formatValue(s.values[i] ?? Number.NaN)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <Axes scale={scale} labels={labels} format={formatValue} />
      {area && firstSeries && firstSeries.values.length > 1 ? (
        <path
          d={`${linePath(firstSeries.values, scale)} L${scale.x(firstSeries.values.length - 1).toFixed(1)},${scale.y(scale.ticks[0] ?? 0).toFixed(1)} L${scale.x(0).toFixed(1)},${scale.y(scale.ticks[0] ?? 0).toFixed(1)} Z`}
          fill={cssVar(tokens.chart.band)}
          data-part="area"
        />
      ) : null}
      {colored.map((s) => (
        <path
          key={s.name}
          d={linePath(s.values, scale)}
          fill="none"
          stroke={cssVar(s.color)}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeDasharray={s.dashed ? DASH : undefined}
          data-series={s.name}
        />
      ))}
      {hover !== null ? (
        <line
          x1={scale.x(hover)}
          x2={scale.x(hover)}
          y1={scale.plotTop}
          y2={scale.plotBottom}
          stroke={cssVar(tokens.chart.axis)}
          strokeWidth="1"
          aria-hidden="true"
        />
      ) : null}
      <HoverZones count={labels.length} scale={scale} onHover={setHover} />
    </ChartFrame>
  );
}

export type AreaChartProps = Omit<LineChartProps, 'area'>;

/** A line chart with the area under the first series filled, starting at zero. */
export function AreaChart(props: AreaChartProps) {
  return <LineChart {...props} area />;
}

/* ---------------------------------------------------------------- Bar chart */

export interface BarDatum {
  label: string;
  value: number;
  /** Colour by meaning. Default is the first chart colour. */
  tone?: 'default' | 'good' | 'bad' | 'muted';
}

export interface BarChartProps {
  label: string;
  bars: BarDatum[];
  formatValue?: ValueFormatter;
  height?: number;
  /** `horizontal` is a ranked list (expenses by category); `vertical` is bars over time. */
  orientation?: 'vertical' | 'horizontal';
  className?: string;
}

const barTone: Record<NonNullable<BarDatum['tone']>, CssVarName> = {
  default: tokens.chart.series1,
  good: tokens.color.good,
  bad: tokens.color.bad,
  muted: tokens.chart.series5,
};

export function BarChart({
  label,
  bars,
  formatValue = defaultFormat,
  height = 240,
  orientation = 'vertical',
  className,
}: BarChartProps) {
  const listId = useId();
  if (orientation === 'horizontal') {
    const max = Math.max(...bars.map((b) => Math.abs(b.value)), 1);
    return (
      <figure className={cx('sq-chart sq-barlist', className)}>
        <figcaption className="sq-sr-only" id={listId}>
          {label}
        </figcaption>
        <ul aria-labelledby={listId}>
          {bars.map((b) => (
            <li key={b.label} className="sq-barlist__row">
              <span className="sq-barlist__label">{b.label}</span>
              <span className="sq-barlist__track" aria-hidden="true">
                <span
                  className="sq-barlist__bar"
                  style={{
                    width: `${((Math.abs(b.value) / max) * 100).toFixed(1)}%`,
                    background: cssVar(barTone[b.tone ?? 'default']),
                  }}
                />
              </span>
              <Num className="sq-barlist__value">{formatValue(b.value)}</Num>
            </li>
          ))}
        </ul>
      </figure>
    );
  }

  const scale = makeScale(
    bars.length,
    bars.map((b) => b.value),
    height,
    true,
  );
  const band = (scale.plotRight - scale.plotLeft) / Math.max(1, bars.length);
  const barWidth = Math.min(48, band * 0.62);
  const every = Math.max(1, Math.ceil(bars.length / 8));
  const zeroY = scale.y(0);
  return (
    <ChartFrame
      label={label}
      height={height}
      className={className}
      table={
        <table>
          <caption>{label}</caption>
          <tbody>
            {bars.map((b) => (
              <tr key={b.label}>
                <th scope="row">{b.label}</th>
                <td>{formatValue(b.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <g aria-hidden="true">
        {scale.ticks.map((t) => (
          <g key={t}>
            <line
              x1={scale.plotLeft}
              x2={scale.plotRight}
              y1={scale.y(t)}
              y2={scale.y(t)}
              stroke={cssVar(tokens.chart.grid)}
            />
            <text x={scale.plotLeft - 8} y={scale.y(t) + 4} textAnchor="end" className="sq-chart__tick">
              {formatValue(t)}
            </text>
          </g>
        ))}
        {bars.map((b, i) => {
          const cx0 = scale.plotLeft + band * (i + 0.5);
          const y = scale.y(b.value);
          return (
            <g key={b.label}>
              <rect
                x={cx0 - barWidth / 2}
                y={Math.min(y, zeroY)}
                width={barWidth}
                height={Math.max(1, Math.abs(zeroY - y))}
                rx="3"
                fill={cssVar(barTone[b.tone ?? 'default'])}
                data-bar={b.label}
              />
              {i % every === 0 ? (
                <text x={cx0} y={scale.plotBottom + 18} textAnchor="middle" className="sq-chart__tick">
                  {b.label}
                </text>
              ) : null}
            </g>
          );
        })}
        <line
          x1={scale.plotLeft}
          x2={scale.plotRight}
          y1={zeroY}
          y2={zeroY}
          stroke={cssVar(tokens.chart.axis)}
        />
      </g>
    </ChartFrame>
  );
}

/* ---------------------------------------------------------------- Forecast chart */

export interface ForecastChartProps {
  /** What the chart shows. Read by screen readers. */
  label: string;
  /** One label per forecast month: "Nov 2026" … (24 months). */
  months: string[];
  /** Base, Best and Worst projected cash, one value per month. Finished values from the run. */
  base: number[];
  best: number[];
  worst: number[];
  /** A Custom scenario line. Chart only: it never changes a card (engine rule). */
  custom?: number[];
  customLabel?: string;
  /** Actual cash before the forecast starts, drawn to the left. */
  history?: { labels: string[]; values: number[] };
  /** Index of the first lower-confidence month. Default 12 (months 13–24). */
  lowConfidenceFrom?: number;
  /**
   * Do not draw below this value. Once cash has run out, how far below zero a line goes says
   * little and squashes the part that matters. Lines flatten at the floor; the table and the
   * hover readout keep the real values.
   */
  floor?: number;
  formatValue?: ValueFormatter;
  height?: number;
  className?: string;
}

/**
 * The cash projection: the Base line inside a Best/Worst band, lighter shading over the
 * lower-confidence months (13–24), and a marked zero line so "cash runs out" is visible.
 */
export function ForecastChart({
  label,
  months,
  base,
  best,
  worst,
  custom,
  customLabel = 'Custom scenario',
  history,
  lowConfidenceFrom = 12,
  floor,
  formatValue = defaultFormat,
  height = 320,
  className,
}: ForecastChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const clip = (values: number[]) => (floor === undefined ? values : values.map((v) => Math.max(v, floor)));
  const dBase = clip(base);
  const dBest = clip(best);
  const dWorst = clip(worst);
  const dCustom = custom ? clip(custom) : undefined;
  const histLabels = history?.labels ?? [];
  const histValues = history?.values ?? [];
  const offset = histValues.length;
  const allLabels = [...histLabels, ...months];
  const scale = makeScale(
    allLabels.length,
    [...histValues, ...dBase, ...dBest, ...dWorst, ...(dCustom ?? [])],
    height,
    true,
  );
  const zeroY = scale.y(0);
  const showLow = lowConfidenceFrom < months.length;
  const lowX = showLow
    ? (scale.x(offset + lowConfidenceFrom - 1) + scale.x(offset + lowConfidenceFrom)) / 2
    : 0;
  const bandPath =
    best.length > 1
      ? `${linePath(dBest, scale, offset)} ${[...dWorst]
          .map((v, i) => ({ v, i }))
          .reverse()
          .map(({ v, i }) => `L${scale.x(i + offset).toFixed(1)},${scale.y(v).toFixed(1)}`)
          .join(' ')} Z`
      : '';
  // Join the history to the forecast so the line does not break at "today".
  const lastHist = histValues[histValues.length - 1];
  const joined = (values: number[]) =>
    lastHist === undefined
      ? linePath(values, scale, offset)
      : `M${scale.x(offset - 1).toFixed(1)},${scale.y(lastHist).toFixed(1)} ${linePath(values, scale, offset).replace(/^M/, 'L')}`;

  const legend: LegendItem[] = [
    ...(history ? [{ name: 'Actual cash', color: tokens.chart.series5 }] : []),
    { name: 'Base', color: tokens.chart.series1 },
    { name: 'Best to Worst range', color: tokens.chart.series1, band: true },
    ...(custom ? [{ name: customLabel, color: tokens.chart.custom, dashed: true }] : []),
    { name: 'Zero cash', color: tokens.chart.zero, dashed: true },
  ];

  const readoutText = () => {
    if (hover === null) return ' ';
    const l = allLabels[hover] ?? '';
    if (hover < offset) return `${l}: actual ${formatValue(histValues[hover] ?? Number.NaN)}`;
    const i = hover - offset;
    const parts = [
      `Base ${formatValue(base[i] ?? Number.NaN)}`,
      `Best ${formatValue(best[i] ?? Number.NaN)}`,
      `Worst ${formatValue(worst[i] ?? Number.NaN)}`,
    ];
    if (custom) parts.push(`${customLabel} ${formatValue(custom[i] ?? Number.NaN)}`);
    return `${l}${i >= lowConfidenceFrom ? ' (lower confidence)' : ''}: ${parts.join(' · ')}`;
  };

  return (
    <ChartFrame
      label={label}
      height={height}
      className={className}
      legend={legend}
      readout={
        <p className="sq-chart__readout" aria-hidden="true">
          {readoutText()}
        </p>
      }
      table={
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Base</th>
              <th scope="col">Best</th>
              <th scope="col">Worst</th>
              {custom ? <th scope="col">{customLabel}</th> : null}
              <th scope="col">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m, i) => (
              <tr key={`${m}-${i}`}>
                <th scope="row">{m}</th>
                <td>{formatValue(base[i] ?? Number.NaN)}</td>
                <td>{formatValue(best[i] ?? Number.NaN)}</td>
                <td>{formatValue(worst[i] ?? Number.NaN)}</td>
                {custom ? <td>{formatValue(custom[i] ?? Number.NaN)}</td> : null}
                <td>{i >= lowConfidenceFrom ? 'Lower confidence' : 'Normal'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      {showLow ? (
        <g aria-hidden="true" data-part="low-confidence">
          <rect
            x={lowX}
            y={scale.plotTop}
            width={scale.plotRight - lowX}
            height={scale.plotBottom - scale.plotTop}
            fill={cssVar(tokens.chart.lowConfidence)}
          />
          <text x={lowX + 6} y={scale.plotTop + 14} className="sq-chart__note">
            Lower confidence · months {lowConfidenceFrom + 1}–{months.length}
          </text>
        </g>
      ) : null}
      <Axes scale={scale} labels={allLabels} format={formatValue} />
      {bandPath ? (
        <path d={bandPath} fill={cssVar(tokens.chart.band)} data-part="band" aria-hidden="true" />
      ) : null}
      <g aria-hidden="true" data-part="zero-line">
        <line
          x1={scale.plotLeft}
          x2={scale.plotRight}
          y1={zeroY}
          y2={zeroY}
          stroke={cssVar(tokens.chart.zero)}
          strokeWidth="1.5"
          strokeDasharray="3 4"
        />
        <text
          x={scale.plotRight}
          y={zeroY - 5}
          textAnchor="end"
          className="sq-chart__note sq-chart__note--zero"
        >
          Cash runs out below this line
        </text>
      </g>
      {histValues.length > 1 ? (
        <path
          d={linePath(histValues, scale)}
          fill="none"
          stroke={cssVar(tokens.chart.series5)}
          strokeWidth="2.5"
          data-series="Actual cash"
        />
      ) : null}
      <path
        d={joined(dBase)}
        fill="none"
        stroke={cssVar(tokens.chart.series1)}
        strokeWidth="2.5"
        strokeLinejoin="round"
        data-series="Base"
      />
      {custom ? (
        <path
          d={joined(dCustom ?? custom)}
          fill="none"
          stroke={cssVar(tokens.chart.custom)}
          strokeWidth="2.5"
          strokeDasharray={DASH}
          strokeLinejoin="round"
          data-series="Custom"
        />
      ) : null}
      {hover !== null ? (
        <line
          x1={scale.x(hover)}
          x2={scale.x(hover)}
          y1={scale.plotTop}
          y2={scale.plotBottom}
          stroke={cssVar(tokens.chart.axis)}
          strokeWidth="1"
          aria-hidden="true"
        />
      ) : null}
      <HoverZones count={allLabels.length} scale={scale} onHover={setHover} />
    </ChartFrame>
  );
}
