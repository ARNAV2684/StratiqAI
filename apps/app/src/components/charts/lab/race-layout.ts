/**
 * Where everything goes on the race to break-even: the scale, the red dots and every word, so no label covers
 * another at any width (Anshuman's review, 23 Dec 2026, item 06). The sums here are positions on the screen; the
 * shares and months are the engine's (rule 6).
 */
import { monthLong } from '@stratiq/ui/nova';
import { OUT_NOW } from '@/lib/format/month-words';
import type { RaceView } from '@/lib/visuals/visuals';

export const ALL = 10_000;
export const pct = (bp: number) => `${Math.round(bp / 100)}%`;
/** The space around the plot: left, right, top, bottom. */
export const PAD = { l: 52, r: 14, t: 24, b: 26 };

type CaseId = keyof RaceView['cases'];
const CASES: readonly CaseId[] = ['base', 'best', 'worst'];
const NAME: Record<CaseId, string> = { base: 'Base', best: 'Best', worst: 'Worst' };

export interface RaceLabel {
  text: string;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  /** `hi` is bold ink, `rk` bold red; none is quiet. */
  tone?: 'hi' | 'rk';
}
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
type Spot = Pick<RaceLabel, 'x' | 'y' | 'anchor'>;

/** The room a label takes, a little generous, so the browser's own letters fit inside it. */
export function boxOf({ text, x, y, anchor, tone }: RaceLabel): Box {
  const size = tone ? 13 : 12;
  const width = text.length * size * 0.58;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
  return { left, right: left + width, top: y - size, bottom: y + size * 0.3 };
}

const apart = (a: Box, b: Box) =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

export function raceLayout(race: RaceView, w: number, h: number) {
  const { months, past, cases, out, outNow, even } = race;
  const n = months.length;
  // The past and the base case fit, up to 200%, and so does the worst case until its cash is gone. A case that
  // shoots off leaves through the edge. Break-even is always on the chart.
  const seen = [...past, ...cases.base];
  const low = Math.min(ALL, ...seen, ...cases.worst.slice(0, out.worst === null ? 0 : out.worst + 1));
  const hi = Math.max(13_000, Math.min(Math.ceil(Math.max(...seen) / 1_000) * 1_000, 20_000) + 1_000);
  const step = hi > 16_000 ? 5_000 : 2_000;
  const lo = Math.max(0, Math.floor((low - 500) / step) * step);
  const ticks = Array.from({ length: Math.ceil((hi - lo) / step) }, (_, i) => lo + i * step);

  const x = (i: number) => PAD.l + (i / (n - 1)) * (w - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (h - PAD.t - PAD.b);
  const at = (c: CaseId, k: number) => ({
    x: x(past.length + k),
    y: y(Math.max(lo, Math.min(hi, cases[c][k]!))),
  });

  /** A red dot where each case's cash is gone, or one at today when it is gone already; a case that lasts has none. */
  const today = { x: x(past.length - 1), y: y(Math.max(lo, Math.min(hi, past.at(-1)!))) };
  const dots = outNow
    ? [{ id: 'base' as const, text: OUT_NOW, ...today }]
    : CASES.flatMap((id) => {
        const k = out[id];
        return k === null ? [] : [{ id, text: `${NAME[id]} runs out`, ...at(id, k) }];
      });
  // The base case's own crossing, or the best case's when the base never gets there.
  const crossId = even.base === null ? 'best' : 'base';
  const crossAt = even[crossId];
  const cross = crossAt === null ? null : { id: crossId, ...at(crossId, crossAt) };

  const taken: Box[] = [...dots, ...(cross ? [cross] : [])].map((d) => ({
    left: d.x - 7,
    right: d.x + 7,
    top: d.y - 7,
    bottom: d.y + 7,
  }));
  const labels: RaceLabel[] = [];
  const fits = (l: RaceLabel) => {
    const b = boxOf(l);
    const inside = b.left >= PAD.l && b.right <= w && b.top >= 0 && b.bottom <= h - PAD.b;
    return inside && taken.every((t) => apart(b, t));
  };
  /** The first free spot of those named, or else the free spot nearest to the first. */
  const put = (text: string, tone: RaceLabel['tone'], spots: Spot[]) => {
    const tries: RaceLabel[] = spots.map((s) => ({ text, tone, ...s }));
    let found = tries.find(fits);
    if (!found) {
      const [to] = tries;
      let best = Infinity;
      for (let py = PAD.t + 10; py <= h - PAD.b - 4; py += 6)
        for (let px = PAD.l; px <= w - PAD.r; px += 6) {
          const l: RaceLabel = { text, tone, x: px, y: py, anchor: 'start' };
          const far = Math.hypot(px - to!.x, py - to!.y);
          if (far < best && fits(l)) [found, best] = [l, far];
        }
    }
    if (!found) return;
    labels.push(found);
    taken.push(boxOf(found));
  };
  /** Beside a point on a line, on the side the line leaves free: under a rising line, over a falling one. */
  const beside = (p: { x: number; y: number }, rising: boolean): Spot[] => {
    const [first, second] = rising ? [20, -10] : [-10, 20];
    return [
      { x: p.x + 9, y: p.y + first, anchor: 'start' },
      { x: p.x - 9, y: p.y + second, anchor: 'end' },
      { x: p.x + 9, y: p.y + second, anchor: 'start' },
      { x: p.x - 9, y: p.y + first, anchor: 'end' },
    ];
  };
  const rises = (c: CaseId) => cases[c].at(-1)! > cases[c][0]!;

  put('Today', undefined, [{ x: x(past.length - 1), y: PAD.t - 9, anchor: 'middle' }]);
  const left = PAD.l + 8;
  put(w < 560 ? 'Break-even' : 'Break-even: money in pays for everything', 'hi', [
    { x: left, y: y(ALL) - 8, anchor: 'start' },
  ]);
  for (const d of dots) put(d.text, 'rk', beside(d, rises(d.id)));
  const end = cases.base.at(-1)!;
  const last = at('base', cases.base.length - 1);
  put(pct(end), 'hi', [
    { x: w - PAD.r - 4, y: last.y + (end > ALL ? 40 : 20), anchor: 'end' },
    { x: w - PAD.r - 4, y: last.y - 10, anchor: 'end' },
  ]);
  // Each outer line is named where it leaves the plot, or at its end.
  for (const id of ['best', 'worst'] as const) {
    const gone = cases[id].findIndex((v) => v > hi || v < lo);
    const p = at(id, gone === -1 ? cases[id].length - 1 : gone);
    put(NAME[id], undefined, [
      { x: p.x - 4, y: p.y - 8, anchor: 'end' },
      { x: p.x + 8, y: p.y + 14, anchor: 'start' },
      { x: p.x - 8, y: p.y + 14, anchor: 'end' },
    ]);
  }
  if (cross?.id === 'base') put(NAME.base, undefined, beside(cross, rises('base')));
  put('Paid from the bank', undefined, [
    { x: left, y: y(lo) - 8, anchor: 'start' },
    { x: left, y: y(ALL) + 18, anchor: 'start' },
  ]);
  return { x, y, hi, lo, ticks, dots, cross, labels };
}

/** What a screen reader hears in place of the picture. */
export function raceSpoken({ months, past, cases, out, outNow }: RaceView): string {
  const ends = CASES.flatMap((id) => {
    const k = out[id];
    return k === null ? [] : [`in ${monthLong(months[past.length + k])} on the ${id} case`];
  });
  const list = ends.length > 1 ? `${ends.slice(0, -1).join(', ')} and ${ends.at(-1)}` : ends[0];
  return [
    `Money in paid for ${pct(past.at(-1)!)} of money out in ${monthLong(months[past.length - 1])}.`,
    `On the base case it reaches ${pct(cases.base.at(-1)!)} by ${monthLong(months.at(-1))}.`,
    outNow ? 'The cash has run out already.' : list && `Cash runs out ${list}.`,
  ]
    .filter(Boolean)
    .join(' ');
}
