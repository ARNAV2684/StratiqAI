'use client';
/**
 * Cash Forecast (S2.2.5), from Nova's page. Arnav, 21 Nov 2026 ("Yes, add all 7"): it shows the V1
 * engine's 24 months, monthly; Nova's 13-week view is shown as arriving later (S2.8.6). The lower-confidence
 * months (month 13 on, or every month under 6 months of history) carry the "Lower confidence" mark (S9 chunk D,
 * one rule with the chart: `lib/home/cash-chart.ts`). Every figure is a run value.
 */
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AS_OF, findResult, seriesOf } from '@stratiq/mock-run';
import {
  ArrivesLater,
  StatusChip,
  MathReveal,
  PageHeader,
  RunwayChart,
  Figures,
  Segmented,
  cents,
  monthCount,
  monthLong,
  monthsX100,
  ppm,
  usePageBriefing,
  type Case,
} from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { NotReadyYet } from '@/components/nova/not-ready';
import { caseAssumption, caseRates } from '@/lib/forecast/case-assumption';
import { useRun } from '@/components/nova/run-context';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { InsightsSection } from '@/components/nova/insights/key-insights';
import { pageInsights } from '@/lib/insights/key-insights';
import { DrillFigure } from '@/components/nova/drill/drill';
import { HomeCardView } from '@/components/nova/home/home-card';
import { cashChart } from '@/lib/home/cash-chart';
import { cashFlowPositiveMonth, lastsWholeForecast } from '@/lib/format/month-words';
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
  const ending = seriesOf(run, 'forecast_ending_cash', selected);
  const inflow = seriesOf(run, 'forecast_cash_revenue', selected);
  const outflow = seriesOf(run, 'forecast_cash_burn', selected);
  const net = seriesOf(run, 'forecast_net_burn', selected);
  const capped = seriesOf(run, 'forecast_revenue_capped', selected);
  const month = (c: Case) => findResult(run, 'projected_runway_month', AS_OF, c)?.value ?? null;
  const fromNow = (c: Case) => findResult(run, 'projected_runway_months_from_now', AS_OF, c)?.value ?? null;
  const lowest = findResult(run, 'lowest_projected_balance', AS_OF, selected)?.value ?? null;
  const lowestMonth = findResult(run, 'lowest_projected_balance_month', AS_OF, selected)?.value ?? null;
  const revRate = findResult(run, 'growth_revenue_raw', AS_OF, selected)?.value ?? null;
  const costRate = findResult(run, 'growth_cost_raw', AS_OF, selected)?.value ?? null;
  const current = findResult(run, 'current_runway_months', AS_OF)?.value ?? null;
  // rules.md §10: with an average burn of zero or less there is no runway figure: "not burning cash".
  const average = findResult(run, 'current_runway_average_net_cash_burn', AS_OF)?.value ?? null;
  const notBurning = current === null && average !== null && average <= 0;
  const cashToday = findResult(run, 'available_cash', AS_OF)?.value ?? null;
  /**
   * A case's tile: when the money runs out; ADR-0101 (Spec section 5): "Not applicable" with the month it
   * turns cash-flow positive when it never does; or the whole forecast.
   */
  const caseTile = (c: Case): [string, string, string] => {
    const positive = cashFlowPositiveMonth(run, c);
    if (positive !== null)
      return ['Not applicable', `Cash-flow positive by ${monthLong(positive)}`, 'cash_flow_positive_month'];
    if (lastsWholeForecast(run, c) || month(c) === null)
      return ['Lasts 24+ months', 'The whole forecast', 'projected_runway_month'];
    return [monthLong(month(c)), `${monthCount(fromNow(c))} from now`, 'projected_runway_month'];
  };
  /** "the bank account empties in May 2027", or "it never runs out: cash-flow positive by October 2027". */
  const caseSaid = (c: Case): string => {
    const positive = cashFlowPositiveMonth(run, c);
    if (positive !== null) return `it never runs out: cash-flow positive by ${monthLong(positive)}`;
    if (month(c) === null) return 'it lasts the whole 24 months';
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
          Runway at today’s burn:{' '}
          <span className="num text-ink">
            {notBurning ? `cash-flow positive (${cents(cashToday)} in the bank)` : monthsX100(current)}
          </span>
          .
        </p>
      </div>
    );
  }
  return (
    <div>
      <PageHeader
        title="Will the money last?"
        sub="A 24-month forecast from your own books. Base follows your average growth over your whole history; Worst and Best hold your hardest and best month of the last six."
        right={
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
        }
      />

      <div className="panels sm:grid-cols-2 xl:grid-cols-4">
        {[
          [
            'Cash today',
            cents(findResult(run, 'available_cash', AS_OF)?.value),
            'Available cash',
            'available_cash',
            '',
          ],
          ...(['base', 'worst', 'best'] as const).map((c) => {
            const [v, sub, metric] = caseTile(c);
            return [`${c.charAt(0).toUpperCase()}${c.slice(1)} case`, v, sub, metric, c];
          }),
        ].map(([l, v, s, metric, scenario]) => (
          <div key={l} className="p-lg">
            <div className="label">{l}</div>
            {/* "Not applicable" (ADR-0101) is wider than a month: one size down so it fits the tile at 1366 px. */}
            <div
              className={clsx(
                'num mt-xs tracking-[-0.03em] text-ink',
                (v?.length ?? 0) > 10 ? 'text-xl' : 'text-2xl',
              )}
            >
              <DrillFigure metric={metric!} period={AS_OF} scenario={scenario} label={l!}>
                {v}
              </DrillFigure>
            </div>
            <div className="text-xs text-muted">
              <Figures text={s} />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-xs text-sm text-ink-2">
        Runway at today’s burn:{' '}
        <span className="num text-ink">
          {notBurning ? (
            // rules.md §10 (ADR-0101): no runway figure; the cash in the bank instead.
            <>
              Cash-flow positive <span className="text-muted">({cents(cashToday)} in the bank)</span>
            </>
          ) : (
            <DrillFigure metric="current_runway_months" period={AS_OF} label="Runway at today’s burn">
              {monthsX100(current)}
            </DrillFigure>
          )}
        </span>
        <span className="text-muted"> (cash today ÷ the average Net Cash Burn of the last 6 months)</span>.{' '}
        <span className="text-muted">{chart.lowerNote}.</span>
      </p>

      {/* Polish item 11: this page's own insights, in the Key insights' shape. */}
      <InsightsSection
        nova="fc-insights"
        title="What this means"
        sub="What happened, why it matters, and what to do next."
        insights={pageInsights(run, 'forecast', rateDigits)}
      />

      <section data-nova="fc-burns" className="mt-xl">
        <h2 className="mb-md text-2xl">The four burns</h2>
        <div className="panels sm:grid-cols-2 xl:grid-cols-4">
          {burnCards(run, view).map((card) => (
            <HomeCardView key={card.id} card={card} headingLevel="h3" />
          ))}
        </div>
      </section>

      <section id="forecast-chart" data-nova="fc-chart" className="panel mt-xl scroll-mt-[80px] p-lg">
        <h2 className="text-lg">Cash at the end of each month</h2>
        <div className="mt-md">
          <RunwayChart
            history={chart.history}
            paths={chart.paths}
            band
            lowerFrom={chart.lowerFrom}
            selected={selected}
            cashOut={
              cashFlowPositiveMonth(run, selected) === null && month(selected)
                ? String(month(selected))
                : null
            }
            dangerCents={run.facts.runway_danger_cents}
            height={360}
          />
        </div>
        <div className="mt-md grid gap-md text-sm text-ink-2 md:grid-cols-3">
          <p>
            Lowest point:{' '}
            <span className="num text-ink">
              <DrillFigure
                metric="lowest_projected_balance"
                period={AS_OF}
                scenario={selected}
                label={`Lowest point (${selected} case)`}
              >
                {cents(lowest)}
              </DrillFigure>
            </span>{' '}
            in {monthLong(lowestMonth)}.
          </p>
          <p>
            Money in grows <span className="num text-ink">{ppm(revRate, rateDigits)}</span> a month on this
            case.
          </p>
          <p>
            Money out moves <span className="num text-ink">{ppm(costRate, rateDigits)}</span> a month.
          </p>
        </div>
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

      <section
        data-nova="fc-table"
        className="panel mt-xl overflow-x-auto p-lg"
        tabIndex={0}
        aria-label="Month by month"
      >
        <h2 className="text-lg">Month by month, {selected} case</h2>
        <table className="table mt-md min-w-[640px]">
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
            {ending.map((r, i) => {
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
                    {capped[i]?.value === 1 && (
                      <span className="ml-2xs text-xs text-muted">growth capped</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-sm text-xs text-muted">
          “Lower confidence” marks the months where the forecast is less sure. “Growth capped” means the
          history grew faster than the cap allows.
        </p>
      </section>

      {/* rules.md section 11, "Limits" (Spec section 6, ADR-0101): said with every forecast; no number changes. */}
      <section data-nova="fc-limits" className="panel mt-xl p-lg">
        <h2 className="text-lg">What this forecast doesn’t know</h2>
        <ul className="mt-sm list-disc space-y-2xs pl-lg text-sm text-ink-2">
          {FORECAST_LIMITS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <div className="mt-xl grid gap-md md:grid-cols-2">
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
