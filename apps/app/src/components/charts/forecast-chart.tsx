'use client';
/**
 * Cash so far, then the forecast on the chosen case, with the other two faint (the redesign, step 4). It takes the
 * figures `cashChart` looked up in the saved run and draws them as they are: below zero the page turns red. A case
 * that shoots up leaves through the top, labelled, so it can't flatten the rest of the picture.
 *
 * Step 5: the Decision Lab adds its what-if (`custom`), in blue, with the chosen case in ink beside it.
 */
import { useId, useState } from 'react';
import { CASE_LABEL, cents, monthLong, monthShort, type Case, type CashPoint } from '@stratiq/ui/nova';
import { Viz, niceStep, points } from './viz';

const CASES: Case[] = ['worst', 'base', 'best'];

/** The figures up the side: from a step below zero (when the chosen case gets there) to above the highest cash. */
export function cashScale(
  history: number[],
  chosen: number[],
): { min: number; max: number; ticks: number[] } {
  const held = Math.max(...history, 1);
  const top = Math.max(held * 1.2, Math.min(Math.max(...chosen, 1) * 1.05, held * 3));
  const step = niceStep(top);
  const max = Math.ceil(top / step) * step;
  const min = Math.min(...chosen, 0) < 0 ? -step : 0;
  const ticks: number[] = [];
  for (let t = min; t <= max + step / 2; t += step) ticks.push(t);
  return { min, max, ticks };
}

export function ForecastChart({
  history,
  paths,
  selected,
  cashOut,
  positive,
  dangerCents,
  lowerFrom = null,
  custom,
  customOut = null,
  blueIsCustom = false,
  span = 24,
  height = 250,
}: {
  history: CashPoint[];
  paths: Record<Case, CashPoint[]>;
  selected: Case;
  /** The month cash reaches zero on the chosen case, as saved; null when it doesn't. */
  cashOut: string | null;
  /** The month the chosen case turns cash-flow positive, when its cash lasts the forecast. */
  positive: string | null;
  /** The "3 months of runway" line, as saved. */
  dangerCents?: number | null;
  /** The first lower-confidence month ('YYYY-MM'). */
  lowerFrom?: string | null;
  /** The what-if's own line, as the trial run worked it out; and the month its cash reaches zero, if it does. */
  custom?: CashPoint[];
  customOut?: string | null;
  /** Blue is the what-if's colour on this page: the chosen case stays in ink even while there is no what-if line. */
  blueIsCustom?: boolean;
  /** How many forecast months to draw. */
  span?: number;
  height?: number;
}) {
  const [at, setAt] = useState<number | null>(null);
  const clip = useId();
  const ahead = (k: Case) => paths[k].slice(0, span);
  const months = [...history.map((p) => p.month), ...ahead('base').map((p) => p.month)];
  const n = months.length;
  const start = Math.max(0, history.length - 1);
  const last = history.at(-1);
  const line = (k: Case) => [...(last ? [last] : []), ...ahead(k)].map((p) => p.cents);
  const { min, max, ticks } = cashScale(
    history.map((p) => p.cents),
    [...ahead(selected), ...(custom ?? [])].map((p) => p.cents),
  );
  const indexOf = (month: string | null) =>
    month === null ? -1 : months.findIndex((m) => monthShort(m) === monthShort(month));
  const tried = custom ? [...(last ? [last] : []), ...custom.slice(0, span)].map((p) => p.cents) : null;
  const outAt = indexOf(cashOut);
  const customAt = custom ? indexOf(customOut) : -1;
  const positiveAt = indexOf(positive);
  const lowerAt = indexOf(lowerFrom);
  if (n < 2) return null;

  return (
    <Viz
      h={height}
      className="grow"
      label={`Cash in the bank: ${history.length} months of history, then the ${CASE_LABEL[selected].toLowerCase()} case for ${ahead('base').length} months.${cashOut ? ` Cash runs out in ${monthLong(cashOut)}.` : ''}${custom ? ` With the what-if, ${customOut ? `it runs out in ${monthLong(customOut)}` : 'it doesn’t run out'}.` : ''}`}
    >
      {({ w, h, tip }) => {
        const [L, R, T, B] = [54, 8, 26, 26];
        const x = (i: number) => L + (i / (n - 1)) * (w - L - R);
        const y = (v: number) => T + (1 - (v - min) / (max - min)) * (h - T - B);
        const inside = (v: number) => Math.max(min, Math.min(max, v));
        const every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor((w - L) / 84))));
        const chosen = line(selected);
        const all = [...history.slice(0, -1).map((p) => p.cents), ...chosen];
        const dry = all.findIndex((v, i) => i > 0 && v < 0);
        const area = (dry < 0 ? all : all.slice(0, dry)).map((v, i) => [x(i), y(v)] as const);
        const areaEnd = dry < 0 ? x(all.length - 1) : x(dry);
        const monthAt = (clientX: number, svg: DOMRect) =>
          Math.max(0, Math.min(n - 1, Math.round(((clientX - svg.left - L) / (w - L - R)) * (n - 1))));
        const say = (i: number) => {
          const past = i < history.length;
          const value = past ? history[i]!.cents : (ahead(selected)[i - history.length]?.cents ?? 0);
          return (
            <>
              <span>
                {monthShort(months[i])}, {past ? 'actual' : CASE_LABEL[selected].toLowerCase()}
              </span>
              <br />
              <b>{cents(past ? value : Math.max(value, 0))}</b>
              <br />
              {!past && custom?.[i - history.length] && (
                <>
                  <b>{cents(Math.max(custom[i - history.length]!.cents, 0))}</b> with this what-if
                  <br />
                </>
              )}
              <span>
                {value <= 0
                  ? 'The bank account is empty here.'
                  : past
                    ? 'in the bank at month end'
                    : 'left in the bank, if this case holds'}
              </span>
            </>
          );
        };
        return (
          <>
            <clipPath id={clip}>
              <rect x={L - 4} y={T - 6} width={Math.max(0, w - L - R + 8)} height={h - T - B + 6} />
            </clipPath>
            {min < 0 && <rect className="v-under" x={L} y={y(0)} width={w - L - R} height={y(min) - y(0)} />}
            {lowerAt >= 0 && (
              <g data-slot="lower-confidence">
                <rect
                  className="v-lower"
                  x={x(lowerAt)}
                  y={T}
                  width={w - R - x(lowerAt)}
                  height={h - T - B}
                />
                {w - R - x(lowerAt) > 110 && (
                  <text className="halo" x={w - R - 6} y={T + 15} textAnchor="end">
                    Lower confidence
                  </text>
                )}
              </g>
            )}
            {ticks.map((t) => (
              <g key={t}>
                <line className={t === 0 ? 'v-axis' : 'v-grid'} x1={L} x2={w - R} y1={y(t)} y2={y(t)} />
                <text className="num" x={L - 8} y={y(t) + 4} textAnchor="end">
                  {cents(t, { compact: true })}
                </text>
              </g>
            ))}
            {months.map(
              (m, i) =>
                i % every === 0 &&
                i < n - every * 0.4 && (
                  <text key={m} x={x(i)} y={h - 6} textAnchor={i === 0 ? 'start' : 'middle'}>
                    {monthShort(m)}
                  </text>
                ),
            )}
            <g clipPath={`url(#${clip})`}>
              {area.length > 1 && (
                <polygon
                  className="v-area"
                  points={points([...area, [areaEnd, y(0)], [area[0]![0], y(0)]])}
                />
              )}
              {CASES.filter((k) => k !== selected).map((k) => (
                <polyline
                  key={k}
                  className="v-ghost"
                  points={points(line(k).map((v, i) => [x(start + i), y(v)]))}
                />
              ))}
              <polyline className="v-hist" points={points(history.map((p, i) => [x(i), y(p.cents)]))} />
              <polyline
                className={tried || blueIsCustom ? 'v-hist' : 'v-line'}
                points={points(chosen.map((v, i) => [x(start + i), y(v)]))}
              />
              {tried && (
                <polyline className="v-line" points={points(tried.map((v, i) => [x(start + i), y(v)]))} />
              )}
            </g>
            {dangerCents && dangerCents < max ? (
              <>
                <line className="v-ghost" x1={L} x2={w - R} y1={y(dangerCents)} y2={y(dangerCents)} />
                {/* On a phone it would sit on the run-out mark; the key under the chart names the line too. */}
                {w > 440 && (
                  <text className="halo" x={L + 6} y={y(dangerCents) - 6}>
                    3 months of runway
                  </text>
                )}
              </>
            ) : null}
            {last && (
              <>
                <line className="v-cur" x1={x(start)} x2={x(start)} y1={T - 6} y2={h - B} />
                <text x={x(start)} y={T - 12} textAnchor="middle" data-slot="today-label">
                  Today
                </text>
              </>
            )}
            {CASES.filter((k) => k !== selected).map((k) => {
              const v = line(k);
              const left = v.findIndex((q) => q > max || q < min);
              const i = left < 0 ? v.length - 1 : left;
              const px = left < 0 ? w - R : x(start + i) + 4;
              const toEnd = left < 0 || px > w - 60;
              return (
                <text
                  key={k}
                  className="halo"
                  x={toEnd ? Math.min(px, w - R) - 4 : px}
                  y={y(inside(v[i] ?? 0)) + ((v[i] ?? 0) > max ? 14 : -7)}
                  textAnchor={toEnd ? 'end' : 'start'}
                >
                  {k}
                </text>
              );
            })}
            {customAt >= 0 && customAt !== outAt && (
              <Mark
                x={x(customAt)}
                y={y(0)}
                w={w}
                text={`${w > 520 ? 'With this: ' : ''}${monthShort(customOut)}`}
                risk
                below
              />
            )}
            {outAt >= 0 ? (
              <Mark x={x(outAt)} y={y(0)} w={w} text={`Runs out ${monthShort(cashOut)}`} risk />
            ) : positiveAt >= 0 ? (
              <Mark
                x={x(positiveAt)}
                y={y(inside(chosen[positiveAt - start] ?? 0))}
                w={w}
                text={`Cash-flow positive ${monthShort(positive)}`}
                below
              />
            ) : null}
            {at !== null && <line className="v-cur" x1={x(at)} x2={x(at)} y1={T} y2={h - B} />}
            <rect
              x={L}
              y={0}
              width={Math.max(0, w - L - R)}
              height={h}
              fill="transparent"
              onPointerMove={(e) => {
                const svg = e.currentTarget.ownerSVGElement;
                if (!svg) return;
                const i = monthAt(e.clientX, svg.getBoundingClientRect());
                setAt(i);
                tip.show(say(i), e);
              }}
              onPointerLeave={() => {
                setAt(null);
                tip.hide();
              }}
            />
          </>
        );
      }}
    </Viz>
  );
}

/** A dot on the line with its words, kept inside the picture. */
function Mark({
  x,
  y,
  w,
  text,
  risk = false,
  below = false,
}: {
  x: number;
  y: number;
  w: number;
  text: string;
  risk?: boolean;
  below?: boolean;
}) {
  const right = x > w * 0.72;
  return (
    <g>
      <circle className={risk ? 'v-dot rk' : 'v-dot'} cx={x} cy={y} r={6} />
      <text
        className={risk ? 'halo rk' : 'halo hi'}
        x={x + (right ? -12 : 12)}
        y={y + (below ? 24 : -12)}
        textAnchor={right ? 'end' : 'start'}
      >
        {text}
      </text>
    </g>
  );
}
