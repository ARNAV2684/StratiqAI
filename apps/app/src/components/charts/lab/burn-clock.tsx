'use client';
/**
 * The burn clock (the Visual Lab): a month's spending laid around one average day, with the hand at the time now and
 * a counter of what has left the bank since midnight. An estimate, and it says so. The engine shared the month out
 * over the day; this draws it and keeps time (rule 6).
 */
import { useSyncExternalStore } from 'react';
import { cents, monthLong } from '@stratiq/ui/nova';
import { useReducedMotion } from '@stratiq/ui/nova/kit';
import { leftToday, partOfDay, payingNow, type ClockView } from '@/lib/visuals/visuals';
import { Viz } from '../viz';

const REST = 'Everything else';
const colour = (i: number, name: string | null) => `var(--p${name === null ? 4 : i})`;

/** Seconds since midnight on the founder's own clock; null until the page is in the browser. */
function useSecondsToday(everySeconds: number): number | null {
  return useSyncExternalStore(
    (changed) => {
      const timer = setInterval(changed, everySeconds * 1000);
      return () => clearInterval(timer);
    },
    () => {
      const now = new Date();
      const seconds = (now.getHours() * 60 + now.getMinutes()) * 60 + now.getSeconds();
      return seconds - (seconds % everySeconds);
    },
    () => null,
  );
}

export function BurnClock({ clock }: { clock: ClockView }) {
  const seconds = useSecondsToday(useReducedMotion() ? 60 : 1);
  const { day, month } = clock;
  const paying = seconds === null ? '…' : (payingNow(day, seconds) ?? 'for everything else');
  const burning = clock.netCashBurn > 0;
  return (
    <div className="bc">
      <Viz
        h={300}
        label={`An average day of ${monthLong(month)} spending: ${day.parts.map((p) => `${p.name ?? REST}, ${partOfDay(p.minutes)}`).join('; ')}.`}
      >
        {({ w, h, tip }) => {
          const size = Math.min(w, h);
          const r = size / 2 - 42;
          const wide = Math.max(14, size * 0.09);
          const at = (part: number, far: number): [number, number] => [
            w / 2 + far * Math.sin(part * 2 * Math.PI),
            h / 2 - far * Math.cos(part * 2 * Math.PI),
          ];
          return (
            <>
              {day.parts.map((p, i) => {
                const [from, to] = [p.fromPpm / 1_000_000, p.toPpm / 1_000_000];
                // Drawn in two halves: an arc can't end where it starts, and one part may be the whole ring.
                const gap = Math.min(0.002, (to - from) / 4);
                const [a, b, c] = [at(from + gap, r), at((from + to) / 2, r), at(to - gap, r)];
                return (
                  <path
                    key={p.name ?? REST}
                    d={`M${a.join()} A${r},${r} 0 0 1 ${b.join()} A${r},${r} 0 0 1 ${c.join()}`}
                    fill="none"
                    stroke={colour(i, p.name)}
                    strokeWidth={wide}
                    {...tip.on(
                      <>
                        <b>{p.name ?? REST}</b>
                        <br />
                        {cents(p.cents)} in {monthLong(month)}
                        <br />
                        <span>{partOfDay(p.minutes)} of every day</span>
                      </>,
                    )}
                  />
                );
              })}
              {[0, 6, 12, 18].map((hour) => {
                // The side labels are wide, so they stand further out.
                const [x, y] = at(hour / 24, r + wide / 2 + (hour % 12 === 0 ? 16 : 24));
                return (
                  <text key={hour} x={x} y={y + 4} textAnchor="middle">
                    {String(hour).padStart(2, '0')}:00
                  </text>
                );
              })}
              <text x={w / 2} y={h / 2 + 34} textAnchor="middle">
                An average day
              </text>
              <text x={w / 2} y={h / 2 + 50} textAnchor="middle">
                in {monthLong(month)}
              </text>
              {seconds !== null && (
                <line
                  className="bc-hand"
                  x1={w / 2}
                  y1={h / 2}
                  x2={w / 2}
                  y2={h / 2 - r - wide / 2 + 2}
                  transform={`rotate(${(seconds / 240).toFixed(3)} ${w / 2} ${h / 2})`}
                  pointerEvents="none"
                />
              )}
              <circle className="bc-hub" cx={w / 2} cy={h / 2} r={7} />
            </>
          );
        }}
      </Viz>
      <div>
        {/* Not read out again every second: the figures below say it standing still. */}
        <p className="vz-say" aria-hidden="true">
          Right now you are paying <b>{paying}</b>.
        </p>
        {burning && (
          <p className="bc-live" aria-hidden="true">
            <span className="bc-n num">{seconds === null ? '$—' : leftToday(clock, seconds)}</span>
            <span>has left the bank since midnight, at {monthLong(month)}’s pace</span>
          </p>
        )}
        <dl className="bc-figs">
          <div>
            <dt>Spent every hour</dt>
            <dd className="num">{cents(day.perHour)}</dd>
          </div>
          <div>
            <dt>Spent every day</dt>
            <dd className="num">{cents(day.perDay)}</dd>
          </div>
          {burning && (
            <div>
              <dt>From the bank, a day</dt>
              <dd className="num">{cents(day.fromBankPerDay)}</dd>
            </div>
          )}
        </dl>
        <ul className="bc-key">
          {day.parts.map((p, i) => (
            <li key={p.name ?? REST}>
              <i aria-hidden="true" style={{ background: colour(i, p.name) }} />
              {p.name ?? REST}
              <b className="num">{partOfDay(p.minutes)}</b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
