'use client';
/**
 * Command Center's top (the redesign, step 4): Nova's read in one strip, then when the money runs out, the cash
 * forecast, and how much of the month's spending was paid for by money in. Pick a case and all of it follows.
 * In the Nova look the months stand round Nova's orb. Every figure is a saved one, looked up (rule 6).
 */
import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AS_OF, findResult, type SavedRun } from '@stratiq/mock-run';
import {
  CountUp,
  Figures,
  MathReveal,
  StatusChip,
  cents,
  monthCount,
  monthLong,
  monthShort,
  monthsX100,
  useMode,
  useNova,
  type Case,
} from '@stratiq/ui/nova';
import { Ring } from '@/components/charts/charts';
import { ForecastChart } from '@/components/charts/forecast-chart';
import { monthMarks, type Mark } from '@/components/charts/month-marks';
import { Say } from '@/components/look/say';
import { Smoke } from '@/components/look/smoke';
import { DrillFigure } from '@/components/nova/drill/drill';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { useViewHref } from '@/components/nova/shell/view-href';
import { caseAssumption, casePlain, caseRates } from '@/lib/forecast/case-assumption';
import {
  NOT_BURNING,
  OUT_NOW,
  cancelledSentence,
  cashFlowPositiveMonth,
  forMonth,
  outOfCash,
} from '@/lib/format/month-words';
import { cashChart } from '@/lib/home/cash-chart';
import { novaReadFigures } from '@/lib/home/nova-read';
import { lastCompleteMonth, type View } from '@/lib/shell/date-range';
import { breakEvenWords } from '@/lib/visuals/visuals';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), { ssr: false });

const ask = (q: string) => window.dispatchEvent(new CustomEvent('nova:ask', { detail: q }));
const CASES: [Case, string][] = [
  ['worst', 'Worst'],
  ['base', 'Base'],
  ['best', 'Best'],
];

export function caseFacts(run: SavedRun, c: Case) {
  const status = run.results.find(
    (r) => r.metric.startsWith('projected_runway_status:') && r.scenario === c && r.value === 1,
  );
  return {
    month: findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null,
    n: findResult(run, 'projected_runway_months_from_now', AS_OF, c)?.value ?? null,
    lasts: status?.metric === 'projected_runway_status:more_than_24_months',
    positive: findResult(run, 'cash_flow_positive_month', AS_OF, c)?.value ?? null,
    /** ADR-0101: the case lasts the forecast and turns cash-flow positive; its month, else null. */
    turnsPositive: cashFlowPositiveMonth(run, c),
    /** Nothing in the bank today: no run-out month is saved, and it doesn't last either. */
    outNow: outOfCash(run, c),
  };
}
type Facts = ReturnType<typeof caseFacts>;

const tileWords = (f: Facts) =>
  f.outNow ? OUT_NOW : f.turnsPositive !== null || f.lasts ? '24+ months' : monthCount(f.n);

function Months({ f }: { f: Facts }) {
  if (f.outNow) return <>0</>;
  if (f.turnsPositive !== null || f.lasts) return <>24+</>;
  if (f.n === null) return <>—</>;
  return <CountUp value={f.n} format={(n) => n.toFixed(0)} />;
}

function Ends({ f }: { f: Facts }) {
  if (f.outNow) return <>The bank is at zero or below today, so the money has run out already.</>;
  if (f.turnsPositive !== null)
    return (
      <>
        On this case the money lasts past the 24 months we forecast: you turn cash-flow positive in{' '}
        <b className="font-semibold">{monthLong(f.turnsPositive)}</b>.
      </>
    );
  if (f.lasts) return <>On this case the money lasts the whole 24 months we forecast.</>;
  return (
    <>
      Money runs out in <b className="font-semibold">{monthLong(f.month)}</b> if this case holds.
    </>
  );
}

/** The next 24 months in a ring, lit while the money lasts. */
function MonthRing({ marks }: { marks: Mark[] }) {
  const at = (deg: number) =>
    `${(50 + 46 * Math.cos((deg * Math.PI) / 180)).toFixed(2)},${(50 + 46 * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {marks.map((m, i) => (
        <path
          key={i}
          className={m === 'first' ? 'out' : m === 'after' ? undefined : 'on'}
          d={`M${at(-90 + i * 15 + 2.6)} A46,46 0 0 1 ${at(-90 + (i + 1) * 15 - 2.6)}`}
        />
      ))}
    </svg>
  );
}

function RevenueCover({ run, f, selected }: { run: SavedRun; f: Facts; selected: Case }) {
  const href = useViewHref();
  const month = lastCompleteMonth(run.company.data_as_of);
  const saved = (metric: string) => findResult(run, metric, month)?.value ?? null;
  const moneyIn = saved('cash_revenue');
  const out = saved('cash_burn');
  const bank = saved('net_cash_burn');
  // The redesign, step 8: what it would take, in customers.
  const breakEven = breakEvenWords(run, month);
  return (
    <section data-nova="cover" className="panel card a-cover">
      <h2>Revenue cover</h2>
      <p className="sub">How much of {monthLong(month)}’s spending money in paid for.</p>
      {moneyIn !== null && out !== null && (
        <div className="cover">
          <dl>
            <dt>Money in</dt>
            <dd className="num">
              <DrillFigure metric="cash_revenue" period={month} label={`Money in, ${monthLong(month)}`}>
                {cents(moneyIn)}
              </DrillFigure>
            </dd>
            {bank !== null && (
              <>
                <dt>{bank < 0 ? 'Left over' : 'From the bank'}</dt>
                <dd className="num">
                  <DrillFigure
                    metric="net_cash_burn"
                    period={month}
                    label={`Net Cash Burn, ${monthLong(month)}`}
                  >
                    {cents(Math.abs(bank))}
                  </DrillFigure>
                </dd>
              </>
            )}
          </dl>
          <Ring
            part={moneyIn}
            whole={out}
            big={cents(moneyIn, { compact: true })}
            small={`of ${cents(out, { compact: true })}`}
            label={`Money in paid for ${cents(moneyIn, { compact: true })} of ${cents(out, { compact: true })} of spending.`}
          />
        </div>
      )}
      <div className="be mt-auto">
        <div className="flex flex-wrap items-center justify-between gap-xs">
          <h3 className="text-md">Cash-flow positive?</h3>
          <StatusChip tone={f.positive ? 'gain' : 'warn'}>
            {f.positive ? monthShort(f.positive) : 'Not on this case'}
          </StatusChip>
        </div>
        <p className="mt-2xs">
          {f.positive ? (
            <>
              On the {selected} case, money in passes money out in {monthLong(f.positive)}.
            </>
          ) : (
            <>On the {selected} case, money out stays above money in for the whole forecast.</>
          )}
        </p>
        {breakEven && (
          <p className="mt-2xs" data-slot="break-even">
            <Say text={breakEven} />
          </p>
        )}
      </div>
      <Link href={href('/spending')} className="btn btn-sm mt-sm self-start">
        See where it went
      </Link>
    </section>
  );
}

export function Hero({ run, view }: { run: SavedRun; view: View }) {
  const [selected, setSelected] = useState<Case>('base');
  const [rateDigits] = useRateDigits();
  const [mode] = useMode();
  const novaOn = useNova((s) => s.novaOn);
  const href = useViewHref();
  const f = caseFacts(run, selected);
  const chart = cashChart(run, view);
  const marks = monthMarks(chart.paths[selected], run.facts.runway_danger_cents);
  // Review fix 5 (6 Dec 2026): a real company's read comes from its saved rows, not only the practice tiles.
  const read = novaReadFigures(run);
  const cancelled = cancelledSentence(run);
  const cashOut = f.turnsPositive !== null || f.lasts || f.month === null ? null : String(f.month);
  const notBurning = read !== null && read.runwayX100 === null;
  const burnRunway = read?.runwayX100 == null ? null : monthsX100(read.runwayX100);
  const [burnBig, burnUnit] = burnRunway?.match(/^(\S+) (months?)$/)?.slice(1) ?? [burnRunway, ''];
  const big = (
    <b className="num">
      <Months f={f} />
    </b>
  );
  const unit = 'months';
  const orb = mode === 'dark' && novaOn;

  return (
    <>
      <section data-nova="hero-read" className="panel thin nova-say">
        {mode === 'light' && novaOn && (
          <div className="h-[56px] w-[56px] shrink-0" aria-hidden="true">
            <NovaOrb mood="idle" size={56} />
          </div>
        )}
        <div className="q">
          <h2 className="label">Nova&apos;s read</h2>
          {read ? (
            // Polish F1 and item 7 (4 Dec 2026): today's available cash, the same figure as the row below;
            // every month named from the run, with its year.
            <p className="text-[1.0625rem] font-medium leading-snug text-ink">
              We have <span className="tabular">{cents(read.cash, { compact: true })}</span> in the bank and{' '}
              {read.burn.value < 0 ? 'made' : 'lost'}{' '}
              <span className="tabular">{cents(Math.abs(read.burn.value), { compact: true })}</span>{' '}
              {forMonth(read.burn.period, read.burn.open)}. {cancelled ? `${cancelled}, so MRR` : 'MRR'} is{' '}
              <span className="tabular">{cents(read.mrr.value, { compact: true })}</span>{' '}
              {forMonth(read.mrr.period, read.mrr.open)}.
            </p>
          ) : (
            <NotReadyYet title="Nova's read of this month">
              Cash, burn, MRR and runway, each in a plain sentence, arrive once your numbers carry the month
              before to compare with.
            </NotReadyYet>
          )}
        </div>
        <button type="button" onClick={() => ask('How long will our money last?')} className="btn btn-sm">
          Ask Nova why
        </button>
      </section>

      <div className="hero-row">
        <div className="a-orb">
          <div className="orb-box">
            <MonthRing marks={marks} />
            {orb ? (
              <NovaOrb mood="idle" size={280} />
            ) : (
              <p className="orb-read relative">
                {big}
                <span className="block text-xl text-ink-2">{unit}</span>
              </p>
            )}
          </div>
          {orb && (
            <p className="orb-read">
              {big} <span className="text-xl text-ink-2">{unit}</span>
            </p>
          )}
          <p className="mt-xs max-w-[34ch] text-[1.0625rem] text-ink-2 [text-wrap:balance]">
            <Ends f={f} />
          </p>
          {burnRunway && (
            <p className="mt-2xs text-sm text-muted">
              Runway at today’s burn: <span className="num text-ink-2">{burnRunway}</span>, if nothing changes
            </p>
          )}
          {notBurning && <p className="mt-2xs text-sm text-muted">{NOT_BURNING}</p>}
        </div>

        <section data-nova="hero-chart" className="panel deep plasma card a-run">
          <Smoke />
          <h2>Runway if past growth continues, {selected} case</h2>
          <div className="reading-row">
            <p>
              {big}
              <span>{unit}</span>
            </p>
            {burnRunway && (
              <p className="also">
                <b className="num">{burnBig}</b>
                <span>
                  {burnUnit ? `${burnUnit} at today’s burn` : 'at today’s burn'}, if nothing changes
                </span>
              </p>
            )}
            {notBurning && <p className="also">{NOT_BURNING}</p>}
          </div>
          {marks.length > 0 && (
            <>
              <div className="ticks" aria-hidden="true">
                {marks.map((m, i) => (
                  <i key={i} className={m} />
                ))}
              </div>
              <p className="cap">
                <span>{monthShort(chart.paths[selected][0]?.month)}</span>
                {f.outNow ? (
                  <b>{OUT_NOW}</b>
                ) : cashOut ? (
                  <b>Runs out {monthShort(cashOut)}</b>
                ) : (
                  <b className="fine">Lasts 24+ months</b>
                )}
                <span>{monthShort(chart.paths[selected].at(-1)?.month)}</span>
              </p>
            </>
          )}
          <div role="radiogroup" aria-label="Forecast case" className="tiles">
            {CASES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected === id}
                onClick={() => setSelected(id)}
                className="tile"
              >
                <b className="num">{tileWords(caseFacts(run, id))}</b>
                <span>{label}</span>
              </button>
            ))}
          </div>
          <p className="mt-sm text-sm text-ink-2">
            <Ends f={f} /> <Figures text={casePlain(run, selected)} />
          </p>
          <div className="mt-xs">
            <MathReveal
              lines={[
                'Runway if past growth continues: the first forecast month the ending cash reaches zero or below',
                caseAssumption(run, selected),
                `Rates used: ${caseRates(run, selected, rateDigits)}`,
                'The forecast starts from the last complete month; growth is capped at 20% a month (10% after month 12)',
              ]}
            />
          </div>
        </section>

        <section data-nova="hero-cash" className="panel thin card a-fc">
          <div className="card-h mb-xs">
            <h2>Cash forecast</h2>
            <Link href={href('/forecast')} className="link text-sm">
              Open the forecast
            </Link>
          </div>
          <ForecastChart
            history={chart.history}
            paths={chart.paths}
            selected={selected}
            cashOut={cashOut}
            positive={f.turnsPositive === null ? null : String(f.turnsPositive)}
            dangerCents={run.facts.runway_danger_cents}
            lowerFrom={chart.lowerFrom}
            span={18}
            height={280}
          />
          <ul className="key mt-sm" aria-label="Chart key">
            <li>
              <i aria-hidden="true" className="ink" /> Actual cash
            </li>
            <li>
              <i aria-hidden="true" /> Forecast, {selected} case
            </li>
            <li>
              <i aria-hidden="true" className="dash" /> Other cases
            </li>
            {(run.facts.runway_danger_cents ?? 0) > 0 && (
              <li>
                <i aria-hidden="true" className="dash" /> 3 months of runway
              </li>
            )}
            {chart.lowerFrom && <li className="text-muted">{chart.lowerNote}</li>}
          </ul>
        </section>

        <RevenueCover run={run} f={f} selected={selected} />
      </div>
    </>
  );
}
