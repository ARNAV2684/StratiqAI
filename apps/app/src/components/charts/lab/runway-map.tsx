'use client';
/**
 * The runway map (the Visual Lab): every mix of growth in money in (across) and money out (up), coloured by how long
 * the cash lasts, with the company as one dot. The engine worked out every square; this colours them (rule 6).
 */
import { monthLong, ppm } from '@stratiq/ui/nova';
import { lastsOnMap, type MapView } from '@/lib/visuals/visuals';
import { Viz } from '../viz';

const shade = (months: number | null): string =>
  months === null ? 'rm-4' : months < 6 ? 'rm-1' : months < 12 ? 'rm-2' : 'rm-3';

export function RunwayMapChart({
  map,
  months,
  onPick,
}: {
  map: MapView['map'];
  /** The forecast's months, so a square can name the one it runs out in. */
  months: string[];
  /** Whole percents, money in then money out. */
  onPick: (moneyIn: number, moneyOut: number) => void;
}) {
  const [rows, cols] = [map.months.length, map.months[0]!.length];
  const held = (v: number, top: number) => Math.max(0, Math.min(top, v / 10_000));
  const [inPct, outPct] = [held(map.you.revenue, cols - 1), held(map.you.cost, rows - 1)];
  const off =
    map.you.revenue < 0 ||
    map.you.cost < 0 ||
    map.you.revenue > (cols - 1) * 10_000 ||
    map.you.cost > (rows - 1) * 10_000;
  return (
    <Viz
      h={360}
      className="grow"
      label={`How long the cash lasts at each mix of growth. You are at ${ppm(map.you.revenue)} a month in money in and ${ppm(map.you.cost)} in money out.`}
    >
      {({ w, h, tip }) => {
        const [L, R, T, B] = [46, 10, 22, 40];
        const [cw, ch] = [(w - L - R) / cols, (h - T - B) / rows];
        const x = (pct: number) => L + (pct + 0.5) * cw;
        const y = (pct: number) => h - B - (pct + 0.5) * ch;
        const even = Math.min(rows, cols) - 1;
        const toLeft = x(inPct) > w - 70;
        return (
          <>
            {map.months.map((row, out) =>
              row.map((m, inn) => (
                <rect
                  key={`${out}-${inn}`}
                  className={`rm-cell ${shade(m)}`}
                  x={L + inn * cw + 1}
                  y={h - B - (out + 1) * ch + 1}
                  width={Math.max(1, cw - 2)}
                  height={Math.max(1, ch - 2)}
                  rx={Math.min(4, cw / 4)}
                  onClick={() => onPick(inn, out)}
                  {...tip.on(
                    <>
                      <b>{lastsOnMap(m)}</b>
                      <br />
                      Money in +{inn}% a month
                      <br />
                      Money out +{out}% a month
                      {m !== null && (
                        <>
                          <br />
                          <span>Runs out {monthLong(months[m - 1])}</span>
                        </>
                      )}
                    </>,
                  )}
                />
              )),
            )}
            <g pointerEvents="none">
              <line className="rm-even" x1={x(0)} y1={y(0)} x2={x(even)} y2={y(even)} />
              <text
                className="halo"
                x={x(even) + (w < 520 ? -8 : 8)}
                y={y(even) + 4}
                textAnchor={w < 520 ? 'end' : 'start'}
              >
                same pace
              </text>
              {map.months[0]!.map(
                (_, pct) =>
                  pct % 4 === 0 && (
                    <text key={pct} className="num" x={x(pct)} y={h - B + 16} textAnchor="middle">
                      {pct}%
                    </text>
                  ),
              )}
              {map.months.map(
                (_, pct) =>
                  pct % 4 === 0 && (
                    <text key={pct} className="num" x={L - 8} y={y(pct) + 4} textAnchor="end">
                      {pct}%
                    </text>
                  ),
              )}
              <text x={w - R} y={h - 4} textAnchor="end">
                Money in grows each month →
              </text>
              <text x={0} y={12}>
                ↑ Money out grows
              </text>
              <circle className="rm-you" cx={x(inPct)} cy={y(outPct)} r={9} />
              <circle className="v-dot" cx={x(inPct)} cy={y(outPct)} r={4} />
              <text
                className="halo hi"
                x={x(inPct) + (toLeft ? -14 : 14)}
                y={y(outPct) + 4}
                textAnchor={toLeft ? 'end' : 'start'}
              >
                {off ? 'You, off the map' : 'You'}
              </text>
            </g>
          </>
        );
      }}
    </Viz>
  );
}
