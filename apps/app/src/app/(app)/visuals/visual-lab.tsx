'use client';
/**
 * The Visual Lab (the redesign, step 8, 9 Dec 2026): Arnav's six new charts, on the company's own saved run. The
 * engine works every figure out from the saved rows (`lib/visuals/visuals.ts`, rules.md section 22); the page only
 * lays them out. A chart whose numbers the run doesn't have yet says so in its own card.
 */
import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHeader, StatusChip, dayLong, monthLong } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { BreakEvenRace } from '@/components/charts/lab/break-even-race';
import { BurnClock } from '@/components/charts/lab/burn-clock';
import { MultipleBars, MultipleDial } from '@/components/charts/lab/burn-multiple';
import { CustomerLayers } from '@/components/charts/lab/customer-layers';
import { FuturesChart, RunOutBars } from '@/components/charts/lab/futures';
import { RunwayMapChart } from '@/components/charts/lab/runway-map';
import { Say } from '@/components/look/say';
import { useRun } from '@/components/nova/run-context';
import { useViewHref } from '@/components/nova/shell/view-href';
import { clockView, futuresView, layersView, mapView, multipleView, raceView } from '@/lib/visuals/visuals';
import { growthLink } from '@/lib/what-if/link';

const NEEDS_FORECAST =
  'This needs cash in the bank and a forecast, which starts once you have 6 complete months of books.';

function Card({
  id,
  title,
  sub,
  thin = false,
  tag,
  missing,
  children,
}: {
  id: string;
  title: string;
  sub: string;
  thin?: boolean;
  tag?: string;
  /** Why the chart can't be drawn yet; null when it can. */
  missing: string | null;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`lab-${id}`}
      data-nova={`lab-${id}`}
      className={clsx('panel card', thin && 'thin')}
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

export function VisualLab() {
  const run = useRun();
  const href = useViewHref();
  const router = useRouter();
  const { futures, map, multiple, race, clock, layers } = useMemo(
    () => ({
      futures: futuresView(run),
      map: mapView(run),
      multiple: multipleView(run),
      race: raceView(run),
      clock: clockView(run),
      layers: layersView(run),
    }),
    [run],
  );
  const why = (view: unknown, reason: string) => (view === null ? reason : null);
  return (
    <div className="stack">
      <PageHeader title="Visual Lab" sub="Six new ways to see your numbers, drawn from your own books." />

      <Card
        id="futures"
        thin
        title="A thousand futures"
        sub="Your own past months, replayed in a random order a thousand times. Instead of one line, you see how wide the possible outcomes are, and how often each run-out month comes up."
        missing={why(futures, NEEDS_FORECAST)}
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
              The base case uses your average growth. Here each replayed month is held to 20% growth (10%
              after the first year), so one unusual month counts for less and the two can differ.
            </p>
          </>
        )}
      </Card>

      <div className="row" style={{ ['--c' as string]: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <Card
          id="map"
          thin
          title="The runway map"
          sub="Every mix of growth in money in and money out, coloured by how long the cash lasts. You are one dot. Point at any square to read it; click it to try it in the Decision Lab."
          missing={why(map, NEEDS_FORECAST)}
        >
          {map && (
            <>
              <p className="vz-say">
                <Say text={map.say} />
              </p>
              <RunwayMapChart
                map={map.map}
                months={map.months}
                onPick={(moneyIn, moneyOut) => router.push(growthLink(href('/lab'), moneyIn, moneyOut))}
              />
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
                After the first 12 months, growth is held to 10% a month, as in your forecast.{' '}
                <Link href={href('/lab')} className="link">
                  Open the Decision Lab
                </Link>
              </p>
            </>
          )}
        </Card>

        <Card
          id="multiple"
          title="The burn multiple"
          sub="How much leaves the bank for each $1 of new yearly revenue you add. One number investors ask about, explained in plain words."
          missing={why(multiple, 'This needs six complete months of both your books and your MRR.')}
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
                  The money that left the bank, divided by the new yearly revenue you added in the same
                  months. New yearly revenue is the rise in MRR × 12, so a customer who leaves takes away from
                  it. Under 1 is very good, 1 to 2 is good, and over 3 means growth is costing too much.
                </p>
              </details>
            </>
          )}
        </Card>
      </div>

      <Card
        id="race"
        thin
        title="The race to break-even"
        sub="Money in chases money out. This shows whether it catches up before the cash runs out, and how much more cash would bridge the gap."
        missing={why(race, NEEDS_FORECAST)}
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
              {race.out !== null && (
                <li>
                  <i aria-hidden="true" className="rk" /> cash runs out
                </li>
              )}
            </ul>
          </>
        )}
      </Card>

      <Card
        id="clock"
        title="The burn clock"
        tag="Estimate"
        sub={
          clock
            ? `${monthLong(clock.month)}’s spending spread evenly over one day. The hand is the time right now, so you see who that moment pays for. Nobody is really paid by the minute: it’s a way to feel the size of it.`
            : 'A month’s spending spread evenly over one day.'
        }
        missing={why(clock, 'This needs a complete month of spending from QuickBooks.')}
      >
        {clock && <BurnClock clock={clock} />}
      </Card>

      <Card
        id="layers"
        thin
        title="Customer layers"
        sub="Your MRR stacked by the month each customer joined. Flat layers mean nobody left; a layer that thins shows customers leaving or paying less."
        missing={why(layers, 'This needs at least two complete months of paying customers from Stripe.')}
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

      <p className="foot">From your QuickBooks and Stripe. Data as of {dayLong(run.company.data_as_of)}.</p>
    </div>
  );
}
