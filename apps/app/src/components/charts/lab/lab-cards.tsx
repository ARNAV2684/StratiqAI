'use client';
/**
 * The Visual Lab's charts as cards (the redesign, step 8, 9 Dec 2026), each on the page it belongs to since 10 Dec
 * 2026 (Arnav: "Visual Labs: remove section, move charts"): customer layers on Revenue, the burn multiple and the race
 * to break-even on Health Check, the burn clock on Spending, the runway map on the Decision Lab. A thousand futures
 * is dropped for now ("drop for now"); its card stays here, unused, so it can come back as it was.
 *
 * The engine works every figure out from the saved rows (`lib/visuals/visuals.ts`, rules.md section 22); a card only
 * lays one out. A chart whose numbers the run doesn't have yet says so in its own card.
 */
import { useMemo, type ReactNode } from 'react';
import { StatusChip, monthLong } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { BreakEvenRace } from './break-even-race';
import { BurnClock } from './burn-clock';
import { MultipleBars, MultipleDial } from './burn-multiple';
import { CustomerLayers } from './customer-layers';
import { FuturesChart, RunOutBars } from './futures';
import { RunwayMapChart } from './runway-map';
import { Say } from '@/components/look/say';
import { useRun } from '@/components/nova/run-context';
import { clockView, futuresView, layersView, mapView, multipleView, raceView } from '@/lib/visuals/visuals';

const NEEDS_FORECAST =
  'This needs cash in the bank and a forecast, which starts once you have 6 complete months of books.';

function Card({
  id,
  title,
  sub,
  thin = false,
  tag,
  missing,
  className,
  children,
}: {
  id: string;
  title: string;
  sub: string;
  thin?: boolean;
  tag?: string;
  /** Why the chart can't be drawn yet; null when it can. */
  missing: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`lab-${id}`}
      data-nova={`lab-${id}`}
      className={clsx('panel card', thin && 'thin', className)}
    >
      <div className="card-h">
        <h2 id={`lab-${id}`}>{title}</h2>
        {missing !== null ? <StatusChip>Not ready yet</StatusChip> : tag && <StatusChip>{tag}</StatusChip>}
      </div>
      <p className="sub mt-3xs">{sub}</p>
      {missing === null ? children : <p className="mt-sm text-sm text-ink-2">{missing}</p>}
    </section>
  );
}

/** The run's view for one chart, worked out once per run (`make` is one of the engine's fixed functions). */
function useView<T>(make: (run: ReturnType<typeof useRun>) => T): T {
  const run = useRun();
  return useMemo(() => make(run), [make, run]);
}

/** Dropped for now (10 Dec 2026); kept so it can come back unchanged. */
export function FuturesCard() {
  const futures = useView(futuresView);
  return (
    <Card
      id="futures"
      thin
      title="A thousand futures"
      sub="Your own past months, replayed in a random order a thousand times. Instead of one line, you see how wide the possible outcomes are, and how often each run-out month comes up."
      missing={futures === null ? NEEDS_FORECAST : null}
    >
      {futures && (
        <>
          <p className="vz-say">
            <Say text={futures.say} />
          </p>
          <FuturesChart futures={futures.futures} cash={futures.cash} />
          <RunOutBars futures={futures.futures} />
          <ul className="key mt-sm" aria-label="Chart key">
            <li>
              <i aria-hidden="true" className="vf-k1" /> 8 in 10 futures
            </li>
            <li>
              <i aria-hidden="true" className="vf-k2" /> half of them
            </li>
            <li>
              <i aria-hidden="true" className="ln" /> the middle future
            </li>
            <li>
              <i aria-hidden="true" className="rk" /> month it runs out, how often
            </li>
          </ul>
          <p className="mt-xs text-xs text-muted">
            The base case uses your average growth. Here each replayed month is held to 20% growth (10% after
            the first year), so one unusual month counts for less and the two can differ.
          </p>
        </>
      )}
    </Card>
  );
}

/** The Decision Lab's runway map: a square fills the editor with its growth (whole percents a month). */
export function RunwayMapCard({
  onPick,
  className,
}: {
  onPick: (moneyIn: number, moneyOut: number) => void;
  className?: string;
}) {
  const map = useView(mapView);
  return (
    <Card
      id="map"
      thin
      title="The runway map"
      sub="Every mix of growth in money in and money out, coloured by how long the cash lasts. You are one dot. Point at any square to read it; click it to try it in the editor."
      missing={map === null ? NEEDS_FORECAST : null}
      className={className}
    >
      {map && (
        <>
          <p className="vz-say">
            <Say text={map.say} />
          </p>
          <RunwayMapChart map={map.map} months={map.months} onPick={onPick} />
          <ul className="key mt-sm" aria-label="Chart key">
            <li>
              <i aria-hidden="true" className="box rm-k1" /> under 6 months
            </li>
            <li>
              <i aria-hidden="true" className="box rm-k2" /> 6 to 11
            </li>
            <li>
              <i aria-hidden="true" className="box rm-k3" /> 12 to 24
            </li>
            <li>
              <i aria-hidden="true" className="box" /> lasts them all
            </li>
          </ul>
          <p className="mt-xs text-xs text-muted">
            After the first 12 months, growth is held to 10% a month, as in your forecast.
          </p>
        </>
      )}
    </Card>
  );
}

/** Health Check's burn multiple. */
export function BurnMultipleCard({ className }: { className?: string }) {
  const multiple = useView(multipleView);
  return (
    <Card
      id="multiple"
      title="The burn multiple"
      sub="How much leaves the bank for each $1 of new yearly revenue you add. One number investors ask about, explained in plain words."
      missing={multiple === null ? 'This needs six complete months of both your books and your MRR.' : null}
      className={className}
    >
      {multiple && (
        <>
          <p className="vz-say">
            <Say text={multiple.say} />
          </p>
          <MultipleDial view={multiple} />
          {multiple.note && (
            <p className="sub my-sm">
              <Say text={multiple.note} />
            </p>
          )}
          {multiple.months.some((m) => m.multiple.status === 'multiple') && (
            <MultipleBars months={multiple.months} />
          )}
          <details className="gloss mt-sm">
            <summary>What is a burn multiple?</summary>
            <p className="mt-2xs text-sm text-ink-2">
              The money that left the bank, divided by the new yearly revenue you added in the same months.
              New yearly revenue is the rise in MRR × 12, so a customer who leaves takes away from it. Under 1
              is very good, 1 to 2 is good, and over 3 means growth is costing too much.
            </p>
          </details>
        </>
      )}
    </Card>
  );
}

/** Health Check's race to break-even. */
export function BreakEvenRaceCard({ className }: { className?: string }) {
  const race = useView(raceView);
  return (
    <Card
      id="race"
      thin
      title="The race to break-even"
      sub="Money in chases money out. This shows whether it catches up before the cash runs out, and how much more cash would bridge the gap."
      missing={race === null ? NEEDS_FORECAST : null}
      className={className}
    >
      {race && (
        <>
          <p className="vz-say">
            <Say text={race.say} />
          </p>
          <BreakEvenRace race={race} />
          <ul className="key mt-sm" aria-label="Chart key">
            <li>
              <i aria-hidden="true" className="ink" /> so far
            </li>
            <li>
              <i aria-hidden="true" className="ln" /> base case
            </li>
            <li>
              <i aria-hidden="true" className="dash" /> worst and best
            </li>
            {Object.values(race.out).some((k) => k !== null) && (
              <li>
                <i aria-hidden="true" className="rk" /> cash runs out
              </li>
            )}
          </ul>
        </>
      )}
    </Card>
  );
}

/** Spending's burn clock. */
export function BurnClockCard({ className }: { className?: string }) {
  const clock = useView(clockView);
  return (
    <Card
      id="clock"
      title="The burn clock"
      tag="Estimate"
      sub={
        clock
          ? `${monthLong(clock.month)}’s spending spread evenly over one day. The hand is the time right now, so you see who that moment pays for. Nobody is really paid by the minute: it’s a way to feel the size of it.`
          : 'A month’s spending spread evenly over one day.'
      }
      missing={clock === null ? 'This needs a complete month of spending from QuickBooks.' : null}
      className={className}
    >
      {clock && <BurnClock clock={clock} />}
    </Card>
  );
}

/** Revenue's customer layers. */
export function CustomerLayersCard({ className }: { className?: string }) {
  const layers = useView(layersView);
  return (
    <Card
      id="layers"
      thin
      title="Customer layers"
      sub="Your MRR stacked by the month each customer joined. Flat layers mean nobody left; a layer that thins shows customers leaving or paying less."
      missing={
        layers === null ? 'This needs at least two complete months of paying customers from Stripe.' : null
      }
      className={className}
    >
      {layers && (
        <>
          <p className="vz-say">
            <Say text={layers.say} />
          </p>
          <CustomerLayers view={layers} />
        </>
      )}
    </Card>
  );
}
