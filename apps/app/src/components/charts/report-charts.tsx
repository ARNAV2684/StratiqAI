/**
 * The Board Report's two charts (the redesign, step 7). Plain drawings at a fixed size that stretch with the
 * sheet, so they print as they look. They draw the saved figures they are given; the sums are positions only.
 */
import { cents, monthShort } from '@stratiq/ui/nova';
import type { ReportPoint } from '@/lib/report/update';

const [W, H, TOP, FOOT] = [340, 170, 26, 24];

/** MRR, one bar a month, the newest in blue with its amount. */
export function MrrBars({ months }: { months: ReportPoint[] }) {
  const most = Math.max(...months.map((m) => m.cents), 1);
  const step = W / months.length;
  const last = months.at(-1);
  if (!last) return null;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`MRR by month, ending at ${cents(last.cents)} in ${monthShort(last.month)}`}
    >
      {months.map((m, i) => {
        const h = Math.max(2, (Math.max(0, m.cents) / most) * (H - TOP - FOOT));
        return (
          <rect
            key={m.month}
            className={m === last ? 'on' : undefined}
            x={i * step + 2}
            y={H - FOOT - h}
            width={step - 5}
            height={h}
            rx={4}
          />
        );
      })}
      {months.length > 1 && (
        <text x={2} y={H - 5}>
          {monthShort(months[0]!.month)}
        </text>
      )}
      <text x={W - 3} y={H - 5} textAnchor="end">
        {monthShort(last.month)}
      </text>
      <text className="num hi" x={W - 3} y={14} textAnchor="end">
        {cents(last.cents)}
      </text>
    </svg>
  );
}

/** Cash from the month's end onward, to the month it runs out or the end of the forecast. */
export function CashAhead({ points, out }: { points: ReportPoint[]; out: string | null }) {
  const first = points[0]!;
  const last = points.at(-1)!;
  const most = Math.max(...points.map((p) => p.cents), 1);
  const x = (i: number) => 8 + (i / (points.length - 1)) * (W - 16);
  const y = (v: number) => H - FOOT - (Math.max(0, v) / most) * (H - TOP - FOOT);
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.cents).toFixed(1)}`).join(' ');
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Cash ahead: ${cents(first.cents)} in ${monthShort(first.month)}, ${out ? `running out in ${monthShort(out)}` : `${cents(last.cents)} in ${monthShort(last.month)}`}`}
    >
      <polygon points={`${line} ${x(points.length - 1)},${y(0)} ${x(0)},${y(0)}`} />
      <line x1={0} x2={W} y1={y(0)} y2={y(0)} />
      <polyline points={line} />
      <circle className={out ? 'rk' : undefined} cx={x(points.length - 1)} cy={y(last.cents)} r={6} />
      <text className="num hi" x={2} y={14}>
        {cents(first.cents)}
      </text>
      <text x={2} y={H - 5}>
        {monthShort(first.month)}
      </text>
      <text className={out ? 'rk' : undefined} x={W - 2} y={H - 5} textAnchor="end">
        {monthShort(last.month)}
      </text>
    </svg>
  );
}
