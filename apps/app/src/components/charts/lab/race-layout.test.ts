// The review of 23 Dec 2026, item 06: "Label the Best and Worst lines. Add a red dot where Worst runs out of cash."
// Answer key: Worst runs out in May 2027 and Base in October 2027; Best lasts the forecast.
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { raceView, type RaceView } from '@/lib/visuals/visuals';
import { boxOf, raceLayout, raceSpoken } from './race-layout';

const race = raceView(practiceRun)!;
/** The chart's width inside its card: a 375 px phone, a tablet, a laptop, a wide screen. */
const WIDTHS = [270, 300, 340, 520, 700, 1100];
const with_ = (change: Partial<RaceView>): RaceView => ({ ...race, ...change });
const RACES: [string, RaceView][] = [
  ['the practice company', race],
  ['both run out in the same month', with_({ out: { base: 7, best: null, worst: 7 } })],
  ['all three run out', with_({ out: { base: 11, best: 14, worst: 6 } })],
  ['they run out at the edge', with_({ out: { base: 23, best: null, worst: 22 } })],
  ['nobody runs out', with_({ out: { base: null, best: null, worst: null } })],
];

describe('a company the forecast treats differently', () => {
  it('keeps break-even at 100% when more comes in than goes out every month', () => {
    const rich = 13_500;
    const flat = (n: number) => Array.from({ length: n }, () => rich);
    for (const share of [1, 1.7]) {
      const up = (v: number[]) => v.map((x) => x * share);
      const r = with_({
        past: up(flat(race.past.length)),
        cases: { base: up(flat(24)), best: up(flat(24)), worst: up(flat(24)) },
        out: { base: null, best: null, worst: null },
      });
      for (const w of WIDTHS) {
        const { labels, lo, hi, y } = raceLayout(r, w, 320);
        expect(lo).toBeLessThan(10_000);
        expect(hi).toBeGreaterThan(10_000);
        const even = labels.find((l) => l.text.startsWith('Break-even'))!;
        expect(Math.abs(even.y - y(10_000))).toBeLessThan(24);
      }
    }
  });

  it('puts one red dot at today, with its words, when the cash is gone already', () => {
    const r = with_({ outNow: true, out: { base: null, best: null, worst: null } });
    for (const w of WIDTHS) {
      const { dots, labels, x } = raceLayout(r, w, 320);
      expect(dots.map((d) => d.x)).toEqual([x(race.past.length - 1)]);
      expect(labels.map((l) => l.text)).toContain('Out of cash now');
    }
    expect(raceSpoken(r)).toContain('The cash has run out already.');
  });
});

describe('the labels on the race to break-even', () => {
  it('names the Best and Worst lines, and each case at the dot where it runs out', () => {
    for (const w of WIDTHS)
      expect(raceLayout(race, w, 320).labels.map((l) => l.text)).toEqual(
        expect.arrayContaining(['Best', 'Worst', 'Worst runs out', 'Base runs out']),
      );
  });

  it('keeps a run-out label off the line it belongs to', () => {
    for (const w of WIDTHS) {
      const { labels, x, y } = raceLayout(race, w, 320);
      for (const [text, id] of [
        ['Worst runs out', 'worst'],
        ['Base runs out', 'base'],
      ] as const) {
        const box = boxOf(labels.find((l) => l.text === text)!);
        const under = race.cases[id]
          .map((v, k) => ({ x: x(race.past.length + k), y: y(v) }))
          .filter((p) => p.x >= box.left && p.x <= box.right);
        expect([w, text, under.some((p) => p.y > box.top && p.y < box.bottom)]).toEqual([w, text, false]);
      }
    }
  });

  it('puts the red dots in May and October 2027, and none on Best', () => {
    const { dots, x } = raceLayout(race, 700, 320);
    const at = (month: string) => x(race.months.indexOf(month));
    expect(dots.map((d) => [d.id, d.x])).toEqual([
      ['base', at('2027-10')],
      ['worst', at('2027-05')],
    ]);
  });

  for (const [what, r] of RACES)
    it(`no label covers another or leaves the chart when ${what}`, () => {
      for (const w of WIDTHS) {
        const { labels } = raceLayout(r, w, 320);
        const boxes = labels.map((l) => ({ text: l.text, ...boxOf(l) }));
        for (const [i, a] of boxes.entries()) {
          expect([a.text, w, a.left >= 0 && a.right <= w && a.top >= 0 && a.bottom <= 320]).toEqual([
            a.text,
            w,
            true,
          ]);
          for (const b of boxes.slice(i + 1)) {
            const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
            expect([w, a.text, b.text, apart]).toEqual([w, a.text, b.text, true]);
          }
        }
      }
    });

  it('says aloud which cases run out, and when', () => {
    expect(raceSpoken(race)).toContain(
      'Cash runs out in October 2027 on the base case and in May 2027 on the worst case.',
    );
    expect(raceSpoken(RACES[4]![1])).not.toContain('runs out');
  });
});
