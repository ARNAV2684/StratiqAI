'use client';
/**
 * The burn multiple (the Visual Lab): a half dial from 0 to 4×, and the six months behind it as bars. The multiples
 * are the engine's (rule 6).
 */
import { monthLong, monthShort } from '@stratiq/ui/nova';
import { multipleWords, ZONE_WORDS, type MultipleView } from '@/lib/visuals/visuals';
import { Viz } from '../viz';

/** The dial's far end, in hundredths. */
const TOP = 400;
const ZONES = ['ef-z1', 'ef-z2', 'ef-z3', 'ef-z4'];

/** Nothing when there is no multiple: the sentence beside it says why. */
export function MultipleDial({ view }: { view: MultipleView }) {
  const { six } = view;
  if (six.status !== 'multiple') return null;
  const pins = [view.latest, view.before].filter((p) => p.multiple.status === 'multiple');
  return (
    <Viz
      h={210}
      label={`Burn multiple ${multipleWords(six)} over the last six months: ${ZONE_WORDS[six.zone].toLowerCase()}.`}
    >
      {({ w, h, tip }) => {
        const [cx, cy] = [w / 2, h - 14];
        const r = Math.min(w / 2 - 18, h - 34);
        const at = (x100: number, far: number): [number, number] => {
          const angle = Math.PI * (1 - Math.max(0, Math.min(x100, TOP)) / TOP);
          return [cx + far * Math.cos(angle), cy - far * Math.sin(angle)];
        };
        const arc = (from: number, to: number) =>
          `M${at(from, r).join()} A${r},${r} 0 0 1 ${at(to, r).join()}`;
        const [a, b] = [at(six.x100, r - 22), at(six.x100, r + 12)];
        return (
          <>
            {ZONES.map((zone, i) => (
              <path key={zone} className={`ef-zone ${zone}`} d={arc(i * 100 + 8, (i + 1) * 100 - 8)} />
            ))}
            {[0, 1, 2, 3, 4].map((v) => {
              const [x, y] = at(v * 100, r - 28);
              return (
                <text key={v} x={x} y={y + 4} textAnchor="middle">
                  {v}×
                </text>
              );
            })}
            {pins.map((p) => {
              const [x, y] = at(p.multiple.status === 'multiple' ? p.multiple.x100 : 0, r);
              return (
                <circle
                  key={p.label}
                  className="ef-pin"
                  cx={x}
                  cy={y}
                  r={5}
                  {...tip.on(
                    <>
                      <b>{p.label}</b>
                      <br />
                      {multipleWords(p.multiple)}
                    </>,
                  )}
                />
              );
            })}
            <line className="ef-needle" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            <text className="hi num ef-big" x={cx} y={cy - 28} textAnchor="middle">
              {multipleWords(six)}
            </text>
            <text x={cx} y={cy - 8} textAnchor="middle">
              {ZONE_WORDS[six.zone]}, last 6 months
            </text>
          </>
        );
      }}
    </Viz>
  );
}

/** One bar a month. A month with no multiple shows a dash, and why when pointed at. */
export function MultipleBars({ months }: { months: MultipleView['months'] }) {
  const tops = months.map(({ multiple: m }) => (m.status === 'multiple' ? m.x100 : null));
  const most = Math.max(200, Math.min(Math.max(...tops.map((t) => t ?? 0)), 300));
  return (
    <Viz
      h={140}
      label={`The burn multiple of each month: ${months.map((m) => `${monthShort(m.month)} ${multipleWords(m.multiple)}`).join(', ')}.`}
    >
      {({ w, h, tip }) => {
        const [T, B] = [20, 22];
        const slot = w / months.length;
        const wide = Math.min(36, slot * 0.55);
        const tall = (x100: number) => Math.max(3, (Math.min(x100, most) / most) * (h - T - B));
        const one = h - B - tall(100);
        return (
          <>
            <line className="v-ghost" x1={0} x2={w} y1={one} y2={one} />
            {months.map(({ month, multiple: m }, i) => {
              const mid = (i + 0.5) * slot;
              const x100 = tops[i] ?? null;
              const height = x100 === null ? 3 : tall(x100);
              const hot = m.status === 'multiple' && (m.zone === 'watch' || m.zone === 'hot');
              return (
                <g
                  key={month}
                  {...tip.on(
                    <>
                      <b>{monthLong(month)}</b>
                      <br />
                      {multipleWords(m)}
                      {m.status === 'multiple' && `: ${ZONE_WORDS[m.zone].toLowerCase()}`}
                    </>,
                  )}
                >
                  <rect
                    className={x100 === null ? 'v-out' : hot ? 'ef-act' : 'ef-ok'}
                    x={mid - wide / 2}
                    y={h - B - height}
                    width={wide}
                    height={height}
                    rx={Math.min(5, height / 2)}
                  />
                  <text className="hi num halo" x={mid} y={h - B - height - 6} textAnchor="middle">
                    {x100 === null ? '—' : `${(x100 / 100).toFixed(1)}×`}
                  </text>
                  <text x={mid} y={h - 4} textAnchor="middle">
                    {monthShort(month).slice(0, 3)}
                  </text>
                </g>
              );
            })}
            <text className="halo" x={w} y={one - 4} textAnchor="end">
              1×
            </text>
          </>
        );
      }}
    </Viz>
  );
}
