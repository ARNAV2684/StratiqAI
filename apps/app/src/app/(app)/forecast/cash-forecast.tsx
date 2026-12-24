'use client';
/**
 * Cash Forecast (S2.2.5), from Nova's page. Arnav, 21 Nov 2026 ("Yes, add all 7"): it shows the V1
 * engine's 24 months, monthly; Nova's 13-week view is shown as arriving later (S2.8.6). The lower-confidence
 * months (month 13 on, or every month under 6 months of history) carry the "Lower confidence" mark (S9 chunk D,
 * one rule with the chart: `lib/home/cash-chart.ts`). Every figure is a run value.
 *
 * The redesign, step 4 (8 Dec 2026): the chart leads, then how far each case gets, the figures behind it, and the
 * months beside what the forecast doesn't know.
 */
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AS_OF, findResult, seriesOf } from '@stratiq/mock-run';
import {
  ArrivesLater,
  CASE_LABEL,
  StatusChip,
  MathReveal,
  PageHeader,
  Figures,
  Segmented,
  cents,
  monthCount,
  monthLong,
  monthsX100,
  usePageBriefing,
  type Case,
} from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { ForecastChart } from '@/components/charts/forecast-chart';
import { MonthBlocks } from '@/components/charts/month-blocks';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useViewHref } from '@/components/nova/shell/view-href';
import { casePlain, caseAssumption, caseRates } from '@/lib/forecast/case-assumption';
import { rateUsedWords } from '@/lib/forecast/rate-used';
import { useRun } from '@/components/nova/run-context';
import { raiseView } from '@/lib/visuals/visuals';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { InsightsSection } from '@/components/nova/insights/key-insights';
import { pageInsights } from '@/lib/insights/key-insights';
import { DrillFigure } from '@/components/nova/drill/drill';
import { HomeCardView } from '@/components/nova/home/home-card';
import { cashChart } from '@/lib/home/cash-chart';
import {
  NOT_BURNING,
  OUT_NOW,
  baseSpan,
  cashFlowPositiveMonth,
  lastsWholeForecast,
  outOfCash,
} from '@/lib/format/month-words';
import { burnCards } from '@/lib/rooms/burns';
import { parseView } from '@/lib/shell/date-range';

/** rules.md section 11, "Limits" (Spec section 6), in plain words. */
const FORECAST_LIMITS = [
  'It follows cash, not free cash flow: equipment and other big purchases aren’t split out yet.',
  'Loan payments and owner payouts inside your spending grow at the same rate as the rest of it.',
  'It carries your own past trend forward. It doesn’t know about hires you’ve planned or contracts you’ve signed.',
  'It doesn’t model seasons: a busy December or a quiet summer isn’t built in.',
  'The further out a month is, the less sure it is, because the timing of bills and payments drifts.',
] as const;

export function CashForecast() {
  const run = useRun();
  const [rateDigits] = useRateDigits();
  const view = parseView(useSearchParams());
  // Arnav, 30 Nov 2026: "Same as Home": actual cash follows the range, with the Best–Worst band and the
  // lower-confidence months from the read API's rule (`lib/home/cash-chart.ts`).
  const chart = cashChart(run, view);
  const [selected, setSelected] = useState<Case>('base');
  const [allMonths, setAllMonths] = useState(false);
  const href = useViewHref();
  const ending = seriesOf(run, 'forecast_ending_cash', selected);
  const inflow = seriesOf(run, 'forecast_cash_revenue', selected);
  const outflow = seriesOf(run, 'forecast_cash_burn', selected);
  const net = seriesOf(run, 'forecast_net_burn', selected);
  const cappedIn = seriesOf(run, 'forecast_revenue_capped', selected);
  const cappedOut = seriesOf(run, 'forecast_cost_capped', selected);
  /** Which side of a month the growth cap held back; null for neither (item 13, 23 Dec 2026). */
  const cappedWords = (i: number): string | null => {
    const [moneyIn, moneyOut] = [cappedIn[i]?.value === 1, cappedOut[i]?.value === 1];
    if (moneyIn && moneyOut) return 'both capped';
    return moneyIn ? 'money in capped' : moneyOut ? 'money out capped' : null;
  };
  const month = (c: Case) => findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null;
  const fromNow = (c: Case) => findResult(run, 'projected_runway_months_from_now', AS_OF, c)?.value ?? null;
  const lowest = findResult(run, 'lowest_projected_balance', AS_OF, selected)?.value ?? null;
  const lowestMonth = findResult(run, 'lowest_projected_balance_month', AS_OF, selected)?.value ?? null;
  const current = findResult(run, 'current_runway_months', AS_OF)?.value ?? null;
  // rules.md §10: with an average burn of zero or less there is no runway figure: "not burning cash".
  const average = findResult(run, 'current_runway_average_net_cash_burn', AS_OF)?.value ?? null;
  const notBurning = current === null && average !== null && average <= 0;
  const cashToday = findResult(run, 'available_cash', AS_OF)?.value ?? null;
  /**
   * A case's tile: when the money runs out; or "24+ months", with the month it turns cash-flow positive when
   * the engine saved one (ADR-0101).
   */
  const caseTile = (c: Case): [string, string, string] => {
    if (outOfCash(run, c)) return [OUT_NOW, 'The bank is at zero or below', 'projected_runway_month'];
    const positive = cashFlowPositiveMonth(run, c);
    if (positive !== null)
      return ['24+ months', `Cash-flow positive by ${monthLong(positive)}`, 'cash_flow_positive_month'];
    if (lastsWholeForecast(run, c) || month(c) === null)
      return ['24+ months', 'The whole forecast', 'projected_runway_month'];
    return [monthLong(month(c)), `${monthCount(fromNow(c))} from now`, 'projected_runway_month'];
  };
  /** "the bank account empties in May 2027", or "the money lasts 24+ months (cash-flow positive by October 2027)". */
  const caseSaid = (c: Case): string => {
    if (outOfCash(run, c)) return 'the money has run out already';
    const positive = cashFlowPositiveMonth(run, c);
    if (positive !== null) return `the money lasts 24+ months (cash-flow positive by ${monthLong(positive)})`;
    if (month(c) === null) return 'the money lasts 24+ months';
    return `the bank account empties in ${monthLong(month(c))}`;
  };

  usePageBriefing('forecast', [
    {
      anchor: 'fc-chart',
      text: `Here are the next two years, month by month. On the base case ${caseSaid('base')}. On the worst case ${caseSaid('worst')}, so that's the case I'd plan around.`,
    },
    {
      anchor: 'fc-table',
      text:
        chart.lowerFrom === chart.paths.base[0]?.month
          ? 'With under six months of history, every month here is lower confidence, so treat the whole forecast as a rough guide.'
          : 'The first twelve months are the firmest. After that I mark them lower confidence, because a forecast gets less sure the further out it goes.',
    },
  ]);

  // ADR-0101 (Spec section 2): no forecast under 6 complete months; runway at today's burn still shows.
  if (seriesOf(run, 'forecast_ending_cash', 'base').length === 0) {
    const months = findResult(run, 'history_months', AS_OF)?.value ?? 0;
    return (
      <div>
        <PageHeader title="Will the money last?" sub="A 24-month forecast from your own books." />
        <NotReadyYet title="The forecast" as="h2">
          Not enough history yet. The forecast needs 6 complete months of books; you have {months}.
        </NotReadyYet>
        <p className="mt-md text-sm text-ink-2">
          {notBurning ? (
            <>
              {NOT_BURNING} <span className="num text-ink">{cents(cashToday)}</span> in the bank.
            </>
          ) : (
            <>
              Runway at today’s burn: <span className="num text-ink">{monthsX100(current)}</span> if nothing
              changes.
            </>
          )}
        </p>
      </div>
    );
  }
  const positive = cashFlowPositiveMonth(run, selected);
  const raise = raiseView(run, selected);
  return (
    <div className="stack">
      <PageHeader
        title="Will the money last?"
        sub={
          <Figures text={`On the base case ${caseSaid('base')}. On the worst case ${caseSaid('worst')}.`} />
        }
      />

      <section id="forecast-chart" data-nova="fc-chart" className="panel thin card scroll-mt-[80px]">
        <div className="card-h">
          <h2>Cash at the end of each month</h2>
          <Segmented
            label="Forecast case"
            value={selected}
            onChange={setSelected}
            options={[
              { id: 'worst', label: 'Worst' },
              { id: 'base', label: 'Base' },
              { id: 'best', label: 'Best' },
            ]}
          />
        </div>
        <p className="sub mb-xs">
          <Figures text={casePlain(run, selected)} /> A 24-month forecast from your own books.
        </p>
        <ForecastChart
          history={chart.history}
          paths={chart.paths}
          selected={selected}
          cashOut={positive === null && month(selected) ? String(month(selected)) : null}
          positive={positive === null ? null : String(positive)}
          dangerCents={run.facts.runway_danger_cents}
          lowerFrom={chart.lowerFrom}
          height={360}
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
          <li className="text-muted">{chart.lowerNote}</li>
        </ul>
        <dl className="facts">
          <div>
            <dt>Lowest point, {monthLong(lowestMonth)}</dt>
            <dd className="num">
              <DrillFigure
                metric="lowest_projected_balance"
                period={AS_OF}
                scenario={selected}
                label={`Lowest point (${selected} case)`}
              >
                {cents(lowest)}
              </DrillFigure>
            </dd>
          </div>
          <div>
            <dt>Money in grows, a month</dt>
            <dd>
              <Figures text={rateUsedWords(run, selected, 'revenue', rateDigits)} />
            </dd>
          </div>
          <div>
            <dt>Money out moves, a month</dt>
            <dd>
              <Figures text={rateUsedWords(run, selected, 'cost', rateDigits)} />
            </dd>
          </div>
        </dl>
        <div className="mt-sm">
          <MathReveal
            lines={[
              'Each month: ending cash = last month’s ending cash + money in − money out',
              caseAssumption(run, selected),
              `Rates used: ${caseRates(run, selected, rateDigits)}`,
              'Growth is capped at 20% a month for months 1–12 and 10% for months 13–24',
            ]}
          />
        </div>
        {/* S9.6.6: the line is the engine's saved runway_danger_cash (S10 E0). "Not ready" only when the run doesn't
            save the figure at all (older runs); a company that isn't burning cash has it saved as unavailable, so
            there is simply no line, and no note. */}
        {!findResult(run, 'runway_danger_cash', AS_OF) && (
          <div className="mt-md">
            <NotReadyYet title="The “3 months of runway” line">
              The warning line on the chart arrives once your numbers save the cash it stands for.
            </NotReadyYet>
          </div>
        )}
      </section>

      <section data-nova="fc-cases" className="panel deep card">
        <h2>How far each case gets</h2>
        <p className="sub">
          One block a month. Base follows your average growth <Figures text={baseSpan(run)} />; Worst and Best
          hold your hardest and best month of the last six.
        </p>
        <MonthBlocks
          rows={(['best', 'base', 'worst'] as const).map((c) => {
            const [v, sub, metric] = caseTile(c);
            const label = `${c.charAt(0).toUpperCase()}${c.slice(1)} case`;
            return {
              id: c,
              path: chart.paths[c],
              say: (
                <>
                  <span className="num block font-semibold text-ink">
                    <DrillFigure metric={metric} period={AS_OF} scenario={c} label={label}>
                      {v}
                    </DrillFigure>
                  </span>
                  <span className="text-muted">
                    <Figures text={sub} />
                  </span>
                </>
              ),
            };
          })}
          selected={selected}
          onSelect={setSelected}
          held={Math.max(...chart.history.map((p) => p.cents), 1)}
          dangerCents={run.facts.runway_danger_cents}
        />
        <ul className="key block-key mt-md" aria-label="Block key">
          <li>
            <i aria-hidden="true" /> safe
          </li>
          <li>
            <i aria-hidden="true" className="tight" /> under three months of runway
          </li>
          <li>
            <i aria-hidden="true" className="first" /> the month it runs out
          </li>
          <li>
            <i aria-hidden="true" className="after" /> after it runs out
          </li>
        </ul>
      </section>

      <dl className="panel figs" style={{ ['--n' as string]: 2 }}>
        <div>
          <dt>Cash today</dt>
          <dd className="num">
            <DrillFigure metric="available_cash" period={AS_OF} label="Cash today">
              {cents(cashToday)}
            </DrillFigure>
          </dd>
          <dd>Available cash</dd>
        </div>
        <div>
          <dt>Runway at today’s burn</dt>
          <dd className="num">
            {notBurning ? (
              // rules.md §10 (ADR-0101): no runway figure; the cash in the bank instead.
              <span className="text-md">{NOT_BURNING}</span>
            ) : (
              <DrillFigure metric="current_runway_months" period={AS_OF} label="Runway at today’s burn">
                {monthsX100(current)}
              </DrillFigure>
            )}
          </dd>
          <dd>
            {notBurning ? (
              <>
                <span className="num">{cents(cashToday)}</span> in the bank
              </>
            ) : (
              <Figures text="If nothing changes: cash today ÷ the average Net Cash Burn of the last 6 months" />
            )}
          </dd>
        </div>
      </dl>

      <section data-nova="fc-burns" className="grid gap-sm">
        <div className="sec">
          <h2>The four burns</h2>
        </div>
        <div className="panels sm:grid-cols-2 xl:grid-cols-4">
          {burnCards(run, view).map((card) => (
            <HomeCardView key={card.id} card={card} headingLevel="h3" />
          ))}
        </div>
      </section>

      {/* Polish item 11: this page's own insights, in the Key insights' shape. */}
      <InsightsSection
        nova="fc-insights"
        title="What this means"
        sub="What happened, why it matters, and what to do next."
        insights={pageInsights(run, 'forecast', rateDigits)}
      />

      <div className="row" style={{ ['--c' as string]: 'minmax(0,1.9fr) minmax(0,1fr)' }}>
        <section data-nova="fc-table" className="panel card">
          <div className="card-h">
            <h2>Month by month, {selected} case</h2>
            {ending.length > 12 && (
              <button type="button" className="link text-sm" onClick={() => setAllMonths((v) => !v)}>
                {allMonths ? 'Show fewer months' : 'Show all months'}
              </button>
            )}
          </div>
          <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Month by month">
            <table className="table mt-sm min-w-[600px]">
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col" className="text-right">
                    Money in
                  </th>
                  <th scope="col" className="text-right">
                    Money out
                  </th>
                  <th scope="col" className="text-right">
                    Net burn
                  </th>
                  <th scope="col" className="text-right">
                    Cash at month end
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">State</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(allMonths ? ending : ending.slice(0, 12)).map((r, i) => {
                  const late = chart.lowerFrom !== null && r.period >= chart.lowerFrom;
                  return (
                    <tr key={r.period} className={clsx(late && 'text-ink-2')}>
                      <td className="num">{monthLong(r.period)}</td>
                      <td className="num text-right">
                        <DrillFigure
                          metric="forecast_cash_revenue"
                          period={r.period}
                          scenario={selected}
                          label={`Money in, ${monthLong(r.period)}`}
                        >
                          {cents(inflow[i]?.value)}
                        </DrillFigure>
                      </td>
                      <td className="num text-right">
                        <DrillFigure
                          metric="forecast_cash_burn"
                          period={r.period}
                          scenario={selected}
                          label={`Money out, ${monthLong(r.period)}`}
                        >
                          {cents(outflow[i]?.value)}
                        </DrillFigure>
                      </td>
                      <td className="num text-right">
                        <DrillFigure
                          metric="forecast_net_burn"
                          period={r.period}
                          scenario={selected}
                          label={`Net burn, ${monthLong(r.period)}`}
                        >
                          {cents(net[i]?.value)}
                        </DrillFigure>
                      </td>
                      <td className={clsx('num text-right', (r.value ?? 0) < 0 && 'text-bad')}>
                        <DrillFigure
                          metric="forecast_ending_cash"
                          period={r.period}
                          scenario={selected}
                          label={`Cash at month end, ${monthLong(r.period)}`}
                        >
                          {cents(r.value)}
                        </DrillFigure>
                      </td>
                      <td className="text-right">
                        {late && <StatusChip>Lower confidence</StatusChip>}
                        {cappedWords(i) && (
                          <span className="ml-2xs text-xs text-muted">{cappedWords(i)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-sm text-xs text-muted">
            “Lower confidence” marks the months where the forecast is less sure. “Capped” means your books
            grew faster than the forecast allows, so that month uses the cap instead.
          </p>
        </section>

        <div className="grid content-start gap-[18px]">
          {/* The redesign, step 8 (rules.md section 22): it follows the case chosen on the chart. */}
          {raise && (
            <section data-nova="fc-raise" className="panel thin card">
              <div className="card-h">
                <h2>When to start raising</h2>
                <StatusChip tone={raise.urgent ? 'risk' : 'mute'}>{CASE_LABEL[selected]} case</StatusChip>
              </div>
              <p className={clsx('raise-when', raise.urgent && 'text-bad')}>{raise.headline}</p>
              <p className="text-sm text-ink-2">{raise.text}</p>
              <details className="gloss mt-sm">
                <summary>Why six months?</summary>
                <p className="mt-2xs text-sm text-ink-2">
                  Most seed and Series A rounds take three to six months from the first meeting to money in
                  the bank. Nova plans for the longer end.
                </p>
              </details>
            </section>
          )}

          {/* rules.md section 11, "Limits" (Spec section 6, ADR-0101): said with every forecast; no number changes. */}
          <section data-nova="fc-limits" className="panel card">
            <h2>What this forecast doesn’t know</h2>
            <ul className="limits mt-2xs">
              {FORECAST_LIMITS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="mt-sm flex flex-wrap gap-xs">
              <Link href={href('/ask')} className="btn btn-sm">
                Tell Nova about one
              </Link>
              <Link href={href('/lab')} className="btn btn-sm">
                Try one in the Decision Lab
              </Link>
            </div>
          </section>
        </div>
      </div>

      <div className="grid gap-md md:grid-cols-2">
        <ArrivesLater title="The next 13 weeks, week by week" when="after the monthly forecast (S9)">
          Nova’s demo built a weekly view from invoices and scheduled bills. V1 forecasts monthly for 24
          months; the weekly view comes back when the engine reads invoices and bills.
        </ArrivesLater>
        <ArrivesLater title="Who owes you" when="with QuickBooks invoices (S7)">
          Open invoices and how late each one is, once QuickBooks is connected.
        </ArrivesLater>
      </div>
    </div>
  );
}
