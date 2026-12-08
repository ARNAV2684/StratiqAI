'use client';
/**
 * The redesign's small charts (step 4, 8 Dec 2026), from Arnav's kit.js. Each takes saved figures and draws them:
 * lengths, heights and angles on the screen are the only sums here, and every number written beside a shape is
 * the saved one (rule 6).
 */
import { cents, monthLong, monthShort } from '@stratiq/ui/nova';
import { Viz, niceStep, points } from './viz';

/** The month under a bar: '2026-11' → "Nov". */
const short = (month: string) => monthShort(month).slice(0, 3);

/** A small trend line that fills its box, ending in a dot. */
export function Spark({
  values,
  h = 40,
  zero = false,
  area = false,
  quiet = false,
  className,
}: {
  values: number[];
  h?: number;
  /** Start the line from zero, so a small change looks small. */
  zero?: boolean;
  area?: boolean;
  /** Draw the line in ink rather than blue. */
  quiet?: boolean;
  className?: string;
}) {
  if (values.length < 2) return null;
  const hi = Math.max(...values);
  const lo = zero ? Math.min(0, ...values) : Math.min(...values);
  return (
    <Viz h={h} className={className}>
      {({ w, h: height }) => {
        const p = values.map(
          (v, i) =>
            [
              4 + (i / (values.length - 1)) * (w - 12),
              hi === lo ? height - 6 : 6 + (1 - (v - lo) / (hi - lo)) * (height - 12),
            ] as const,
        );
        const end = p.at(-1)!;
        return (
          <>
            {area && hi !== lo && (
              <polygon className="v-area" points={points([...p, [end[0], height], [p[0]![0], height]])} />
            )}
            <polyline className={quiet ? 'v-hist thin' : 'v-line thin'} points={points(p)} />
            <circle cx={end[0]} cy={end[1]} r={4} className="v-end" />
          </>
        );
      }}
    </Viz>
  );
}

/** Money in above the line, money out below it. */
export function InOut({
  money,
  label,
  h = 230,
}: {
  money: { month: string; in: number; out: number }[];
  label: string;
  h?: number;
}) {
  if (money.length === 0) return null;
  const most = Math.max(...money.map((m) => m.in), 1);
  const least = Math.max(...money.map((m) => m.out), 1);
  return (
    <Viz h={h} className="grow" label={label}>
      {({ w, h: height, tip }) => {
        const [T, B] = [20, 24];
        const k = (height - T - B) / (most + least);
        const y0 = T + most * k;
        const step = w / money.length;
        const bar = Math.min(26, step * 0.56);
        const end = money.at(-1)!;
        return (
          <>
            {money.map((m, i) => (
              <g
                key={m.month}
                opacity={i === money.length - 1 ? 1 : 0.62}
                {...tip.on(
                  <>
                    <b>{monthLong(m.month)}</b>
                    <br />
                    In {cents(m.in)}
                    <br />
                    Out {cents(m.out)}
                  </>,
                )}
              >
                <rect x={i * step} y={T} width={step} height={height - T - B} fill="transparent" />
                <rect
                  className="v-in"
                  x={i * step + (step - bar) / 2}
                  y={y0 - m.in * k}
                  width={bar}
                  height={Math.max(0, m.in * k)}
                  rx={4}
                />
                <rect
                  className="v-out"
                  x={i * step + (step - bar) / 2}
                  y={y0 + 1}
                  width={bar}
                  height={Math.max(0, m.out * k)}
                  rx={4}
                />
              </g>
            ))}
            <line className="v-axis" x1={0} x2={w} y1={y0} y2={y0} />
            {money.map(
              (m, i) =>
                (money.length - 1 - i) % Math.max(1, Math.ceil(44 / step)) === 0 && (
                  <text key={m.month} x={i * step + step / 2} y={height - 5} textAnchor="middle">
                    {short(m.month)}
                  </text>
                ),
            )}
            {money.length > 3 && w > 260 && (
              <>
                <text className="hi halo num" x={w - step - 2} y={y0 - end.in * k + 10} textAnchor="end">
                  In {cents(end.in, { compact: true })}
                </text>
                <text className="hi halo num" x={w - step - 2} y={y0 + end.out * k - 2} textAnchor="end">
                  Out {cents(end.out, { compact: true })}
                </text>
              </>
            )}
          </>
        );
      }}
    </Viz>
  );
}

/** Part of a whole as a ring, with words in the middle. */
export function Ring({
  part,
  whole,
  big,
  small,
  label,
  h = 132,
}: {
  part: number;
  whole: number;
  big: string;
  small: string;
  label: string;
  h?: number;
}) {
  return (
    <Viz h={h} label={label}>
      {({ w, h: height }) => {
        const size = Math.min(w, height);
        const r = size / 2 - 8;
        const around = 2 * Math.PI * r;
        const filled = whole > 0 ? Math.max(0, Math.min(1, part / whole)) : 0;
        const c = { cx: w / 2, cy: height / 2, r, fill: 'none', strokeWidth: 11 };
        return (
          <>
            <circle {...c} className="v-track" />
            {filled > 0 && (
              <circle
                {...c}
                className="v-ring"
                strokeLinecap="round"
                strokeDasharray={`${filled * around} ${around}`}
                transform={`rotate(-90 ${w / 2} ${height / 2})`}
              />
            )}
            <text
              className="hi num"
              x={w / 2}
              y={height / 2 + 3}
              textAnchor="middle"
              style={{ fontSize: size * 0.17 }}
            >
              {big}
            </text>
            <text className="num" x={w / 2} y={height / 2 + 21} textAnchor="middle">
              {small}
            </text>
          </>
        );
      }}
    </Viz>
  );
}

/** A named share of a total; `cents` is null for "everyone else", which is drawn from what is left. */
export interface Slice {
  name: string;
  cents: number | null;
}

/** The sizes to draw: each saved figure, and what's left of the total for "everyone else". Positions only. */
export function drawn(slices: Slice[], total: number): { slice: Slice; size: number }[] {
  let left = total;
  for (const s of slices) left -= s.cents ?? 0;
  return slices.map((slice) => ({ slice, size: slice.cents ?? Math.max(0, left) })).filter((d) => d.size > 0);
}

const wholeOf = (parts: { size: number }[]) => {
  let whole = 0;
  for (const p of parts) whole += p.size;
  return whole;
};

export function Donut({
  slices,
  total,
  label,
  h = 150,
}: {
  slices: Slice[];
  total: number;
  label: string;
  h?: number;
}) {
  const parts = drawn(slices, total);
  const whole = wholeOf(parts);
  return (
    <Viz h={h} label={label}>
      {({ w, h: height, tip }) => {
        const r = (Math.min(w, height) - 4) / 2;
        const q = r * 0.6;
        const at = (rad: number, a: number) =>
          `${(w / 2 + rad * Math.cos(a)).toFixed(1)},${(height / 2 + rad * Math.sin(a)).toFixed(1)}`;
        let a = -Math.PI / 2;
        return parts.map(({ slice, size }) => {
          const turn = (size / whole) * Math.PI * 2;
          const from = a;
          // A ring in one piece would start and end on the same point, and not be drawn.
          const to = from + Math.min(turn, Math.PI * 2 - 0.001);
          a = from + turn;
          const gap = parts.length > 1 ? Math.min(0.018, turn / 4) : 0;
          const big = to - from > Math.PI ? 1 : 0;
          return (
            <path
              key={slice.name}
              fill={`var(--p${slices.indexOf(slice)})`}
              d={`M${at(r, from + gap)} A${r},${r} 0 ${big} 1 ${at(r, to - gap)} L${at(q, to - gap)} A${q},${q} 0 ${big} 0 ${at(q, from + gap)} Z`}
              {...tip.on(
                <>
                  <b>{slice.name}</b>
                  {slice.cents !== null && (
                    <>
                      <br />
                      {cents(slice.cents)}
                    </>
                  )}
                </>,
              )}
            />
          );
        });
      }}
    </Viz>
  );
}

/** How many of a hundred dots each part gets: whole dots, the biggest leftovers rounded up, so they add to 100. */
export function hundred(sizes: number[]): number[] {
  const whole = wholeOf(sizes.map((size) => ({ size })));
  if (whole <= 0) return sizes.map(() => 0);
  const exact = sizes.map((s) => (s / whole) * 100);
  const dots = exact.map(Math.floor);
  let missing = 100;
  for (const d of dots) missing -= d;
  exact
    .map((e, i) => ({ over: e - Math.floor(e), i }))
    .sort((a, b) => b.over - a.over)
    .slice(0, missing)
    .forEach(({ i }) => (dots[i] = dots[i]! + 1));
  return dots;
}

/** A hundred dots, coloured by who was paid: one dot for every hundredth of the month's spending. */
export function HundredDots({ slices, total, label }: { slices: Slice[]; total: number; label: string }) {
  const parts = drawn(slices, total);
  return (
    <div className="hund" role="img" aria-label={label}>
      {hundred(parts.map((p) => p.size)).flatMap((n, i) =>
        Array.from({ length: n }, (_, j) => (
          <i key={`${i}-${j}`} style={{ background: `var(--p${slices.indexOf(parts[i]!.slice)})` }} />
        )),
      )}
    </div>
  );
}

export interface PlanLine {
  key: string;
  label: string;
  /** Its saved MRR in each of the chart's months. */
  values: number[];
}

/** MRR by plan: a column a month, a colour a plan. */
export function PlanColumns({
  months,
  totals,
  plans,
  label,
  h = 290,
}: {
  months: string[];
  totals: number[];
  plans: PlanLine[];
  label: string;
  h?: number;
}) {
  if (months.length === 0) return null;
  const most = Math.max(...totals, 1);
  const step = niceStep(most);
  const ticks: number[] = [];
  for (let t = 0; t <= most; t += step) ticks.push(t);
  return (
    <Viz h={h} className="grow" label={label}>
      {({ w, h: height, tip }) => {
        const [L, T, B] = [52, 26, 24];
        const k = (height - T - B) / most;
        const col = (w - L) / months.length;
        const bar = Math.min(54, col * 0.66);
        const every = Math.max(1, Math.ceil(36 / col));
        return (
          <>
            {ticks.map((t) => (
              <g key={t}>
                <line
                  className={t ? 'v-grid' : 'v-axis'}
                  x1={L}
                  x2={w}
                  y1={height - B - t * k}
                  y2={height - B - t * k}
                />
                <text className="num" x={L - 8} y={height - B - t * k + 4} textAnchor="end">
                  {cents(t, { compact: true })}
                </text>
              </g>
            ))}
            {months.map((m, i) => {
              const x = L + i * col + (col - bar) / 2;
              let y = height - B;
              const stack = plans.map((p, j) => {
                const size = (p.values[i] ?? 0) * k;
                y -= size;
                return { key: p.key, y, size, fill: `var(--q${Math.min(j, 4)})` };
              });
              return (
                <g
                  key={m}
                  {...tip.on(
                    <>
                      <b>{cents(totals[i])}</b> in {monthLong(m)}
                      {plans.map((p) =>
                        p.values[i] ? (
                          <span key={p.key}>
                            <br />
                            {p.label} {cents(p.values[i])}
                          </span>
                        ) : null,
                      )}
                    </>,
                  )}
                >
                  <rect x={L + i * col} y={T} width={col} height={height - T - B} fill="transparent" />
                  {stack.map(
                    (s) =>
                      s.size > 0 && (
                        <rect
                          key={s.key}
                          x={x}
                          y={s.y + 1}
                          width={bar}
                          height={Math.max(1, s.size - 2)}
                          rx={4}
                          fill={s.fill}
                        />
                      ),
                  )}
                  {(months.length - 1 - i) % every === 0 && (
                    <text x={x + bar / 2} y={height - 5} textAnchor="middle">
                      {short(m)}
                    </text>
                  )}
                  {i === months.length - 1 && (
                    <text className="hi num" x={x + bar / 2} y={y - 7} textAnchor="middle">
                      {cents(totals[i], { compact: true })}
                    </text>
                  )}
                </g>
              );
            })}
          </>
        );
      }}
    </Viz>
  );
}

/** One line a month, as long as what that month added; the newest in blue. */
export function MonthLollipops({
  months,
  label,
}: {
  months: { month: string; cents: number }[];
  label: string;
}) {
  if (months.length === 0) return null;
  const most = Math.max(...months.map((m) => m.cents), 1);
  return (
    <Viz h={months.length * 25} className="grow" label={label}>
      {({ w, h }) => {
        const row = h / months.length;
        const L = 44;
        const k = Math.max(0, w - L - 84) / most;
        return months.map((m, i) => {
          const y = i * row + row / 2;
          const x = L + Math.max(0, m.cents) * k;
          const now = i === months.length - 1;
          return (
            <g key={m.month} className={now ? 'lolly now' : 'lolly'}>
              <text x={0} y={y + 4}>
                {short(m.month)}
              </text>
              <line x1={L} x2={x} y1={y} y2={y} />
              <circle cx={x} cy={y} r={now ? 8 : 5.5} />
              <text className={now ? 'hi num' : 'num'} x={x + 14} y={y + 4}>
                {cents(m.cents, { sign: true })}
              </text>
            </g>
          );
        });
      }}
    </Viz>
  );
}

export interface BridgeStep {
  name: string;
  /** The saved change; null for "everyone else", which is drawn from what is left. */
  change: number | null;
  isNew?: boolean;
}

interface Total {
  name: string;
  cents: number;
}

/** Each bar's bottom and top on the screen, the steps standing on one another. */
function bridgeBars(from: Total, to: Total, steps: BridgeStep[]) {
  let rest = to.cents - from.cents;
  for (const s of steps) rest -= s.change ?? 0;
  const total = (t: Total) => ({
    name: t.name,
    a: 0,
    b: t.cents,
    text: cents(t.cents, { compact: true }),
    cls: 'br-tot',
    tip: cents(t.cents),
  });
  const bars = [total(from)];
  let at = from.cents;
  for (const s of steps) {
    const a = at;
    at += s.change ?? rest;
    if (a === at) continue;
    bars.push({
      name: s.name,
      a,
      b: at,
      text: s.change === null ? '' : cents(s.change, { compact: true, sign: true }),
      cls: s.isNew ? 'br-new' : at > a ? 'br-up' : 'br-down',
      tip: s.change === null ? '' : cents(s.change, { sign: true }),
    });
  }
  return [...bars, total(to)];
}

/** From one month's spending to the next: a step for each payee's change. */
export function Bridge({
  from,
  to,
  steps,
  label,
  h = 300,
}: {
  from: Total;
  to: Total;
  steps: BridgeStep[];
  label: string;
  h?: number;
}) {
  const bars = bridgeBars(from, to, steps);
  const top = Math.max(...bars.flatMap((b) => [b.a, b.b]), 1);
  return (
    <Viz h={h} className="grow" label={label}>
      {({ w, h: height, tip }) => {
        const [T, B] = [30, 28];
        const k = (height - T - B) / top;
        const y = (v: number) => height - B - v * k;
        const col = w / bars.length;
        const bar = Math.min(74, col * 0.66);
        // On a phone the steps stand too close for their figures, which the list beside the chart gives.
        const tight = col < 54;
        const fits = Math.max(3, Math.floor(col / (tight ? 8 : 6.8)));
        return (
          <>
            {bars.map((b, i) => {
              const x = i * col + (col - bar) / 2;
              const high = Math.max(b.a, b.b);
              const word = b.name.length > fits ? b.name.split(' ')[0]! : b.name;
              return (
                <g
                  key={`${b.name}-${i}`}
                  {...tip.on(
                    <>
                      <b>{b.name}</b>
                      {b.tip && (
                        <>
                          <br />
                          {b.tip}
                        </>
                      )}
                      {b.cls === 'br-new' && (
                        <>
                          <br />
                          <span>New this month</span>
                        </>
                      )}
                    </>,
                  )}
                >
                  <rect
                    className={b.cls}
                    x={x}
                    y={y(high)}
                    width={bar}
                    height={Math.max(4, y(Math.min(b.a, b.b)) - y(high))}
                    rx={7}
                  />
                  {i < bars.length - 1 && (
                    <line className="v-grid" x1={x + bar} x2={x + col} y1={y(b.b)} y2={y(b.b)} />
                  )}
                  <text className="hi num" x={x + bar / 2} y={y(high) - 8} textAnchor="middle">
                    {tight && b.cls !== 'br-tot' ? '' : b.text}
                  </text>
                  <text x={x + bar / 2} y={height - 7} textAnchor="middle">
                    {word.length > fits ? `${word.slice(0, fits - 1)}…` : word}
                  </text>
                </g>
              );
            })}
            <line className="v-axis" x1={0} x2={w} y1={height - B} y2={height - B} />
          </>
        );
      }}
    </Viz>
  );
}

export interface Zone {
  /** Where the zone ends, in months. */
  to: number;
  name: string;
  cls: string;
}

/** How many months the money lasts, on a bar cut into the badge's zones. */
export function Zones({
  months,
  words,
  zones,
  label,
}: {
  months: number;
  words: string;
  zones: Zone[];
  label: string;
}) {
  const end = zones.at(-1)!.to;
  return (
    <Viz h={146} label={label}>
      {({ w }) => {
        const x = (m: number) => (Math.min(m, end) / end) * w;
        const [y, h] = [64, 22];
        const here = Math.max(9, Math.min(w - 9, x(months)));
        const anchor = here < 80 ? 'start' : here > w - 80 ? 'end' : 'middle';
        return (
          <>
            {zones.map((z, i) => {
              const from = i ? zones[i - 1]!.to : 0;
              const inZone = months >= from && (months < z.to || i === zones.length - 1);
              return (
                <g key={z.name}>
                  <rect
                    className={z.cls}
                    x={x(from) + (i ? 2 : 0)}
                    y={y}
                    width={Math.max(0, x(z.to) - x(from) - (i ? 2 : 0))}
                    height={h}
                    rx={7}
                    opacity={inZone ? 0.92 : 0.4}
                  />
                  <text x={x(from)} y={y + h + 18} textAnchor={i ? 'middle' : 'start'}>
                    {from}
                  </text>
                  <text x={(x(from) + x(z.to)) / 2} y={y + h + 38} textAnchor="middle">
                    {z.name}
                  </text>
                </g>
              );
            })}
            <text x={w} y={y + h + 18} textAnchor="end">
              {end}
            </text>
            <path d={`M${here},${y - 5} l-9,-13 h18 z`} className="v-here" />
            <text
              className="hi num"
              x={anchor === 'start' ? 0 : anchor === 'end' ? w : here}
              y={y - 28}
              textAnchor={anchor}
              style={{ fontSize: 15 }}
            >
              {words}
            </text>
          </>
        );
      }}
    </Viz>
  );
}

/** Checks passed and checks to look at, as a ring cut into equal pieces. */
export function PartsRing({ parts, words, label }: { parts: boolean[]; words: string; label: string }) {
  return (
    <Viz h={180} label={label}>
      {({ w, h }) => {
        const r = Math.min(w, h) / 2 - 12;
        const each = 360 / parts.length;
        const at = (deg: number) =>
          `${(w / 2 + r * Math.cos((deg * Math.PI) / 180)).toFixed(1)},${(h / 2 + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
        return (
          <>
            {parts.map((ok, i) => (
              <path
                key={i}
                className={ok ? 'v-part' : 'v-part no'}
                d={`M${at(-90 + i * each + 8)} A${r},${r} 0 0 1 ${at(-90 + (i + 1) * each - 2)}`}
              />
            ))}
            <text className="hi num" x={w / 2} y={h / 2 + 10} textAnchor="middle" style={{ fontSize: 28 }}>
              {words}
            </text>
          </>
        );
      }}
    </Viz>
  );
}
