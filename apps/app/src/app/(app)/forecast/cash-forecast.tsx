'use client';
/**
 * Cash Forecast (S2.2.5), from Nova's page. Arnav, 21 Nov 2026 ("Yes, add all 7"): it shows the V1
 * engine's 24 months, monthly; Nova's 13-week view is shown as arriving later (S2.8.6). Months 13–24 carry
 * the "Estimated" mark (L13: lower confidence). Every figure is a run value.
 */
import { useState } from 'react';
import { AS_OF, findResult, seriesOf, type SavedRun } from '@stratiq/mock-run';
import {
  ArrivesLater,
  HonestBadge,
  MathReveal,
  PageHeader,
  RunwayChart,
  Figures,
  Segmented,
  cents,
  monthCount,
  monthLong,
  ppm,
  usePageBriefing,
  type Case,
  type CashPoint,
} from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';

const points = (run: SavedRun, metric: string, scenario: '' | Case = ''): CashPoint[] =>
  seriesOf(run, metric, scenario).map((r) => ({ month: r.period, cents: r.value ?? 0 }));

export function CashForecast() {
  const run = useRun();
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

  usePageBriefing('forecast', [
    {
      anchor: 'fc-chart',
      text: `Here are the next two years, month by month. On the base case the bank account empties in ${monthLong(month('base'))}. On the worst case it's ${monthLong(month('worst'))}, so that's the date I'd plan around.`,
    },
    {
      anchor: 'fc-table',
      text: 'The first twelve months are the firmest. After that I mark everything as estimated, because a forecast gets less sure the further out it goes.',
    },
  ]);

  return (
    <div>
      <PageHeader
        title="Will the money last?"
        sub="A 24-month forecast from your own last three, six and twenty-four months. Base, Best and Worst use different stretches of your history."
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
          ['Cash today', cents(findResult(run, 'available_cash', AS_OF)?.value), 'Available cash'],
          ['Base case', monthLong(month('base')), `${monthCount(fromNow('base'))} from now`],
          ['Worst case', monthLong(month('worst')), `${monthCount(fromNow('worst'))} from now`],
          ['Best case', month('best') ? monthLong(month('best')) : 'Lasts 24+ months', 'The whole forecast'],
        ].map(([l, v, s]) => (
          <div key={l} className="p-lg">
            <div className="label">{l}</div>
            <div className="num mt-xs text-2xl tracking-[-0.03em] text-ink">{v}</div>
            <div className="text-xs text-muted">
              <Figures text={s} />
            </div>
          </div>
        ))}
      </div>

      <section data-nova="fc-chart" className="panel mt-xl p-lg">
        <h2 className="text-lg">Cash at the end of each month</h2>
        <div className="mt-md">
          <RunwayChart
            history={points(run, 'cash_month_end').slice(-6)}
            paths={{
              base: points(run, 'forecast_ending_cash', 'base'),
              best: points(run, 'forecast_ending_cash', 'best'),
              worst: points(run, 'forecast_ending_cash', 'worst'),
            }}
            selected={selected}
            cashOut={month(selected) ? String(month(selected)) : null}
            dangerCents={run.facts.runway_danger_cents}
            height={360}
          />
        </div>
        <div className="mt-md grid gap-md text-sm text-ink-2 md:grid-cols-3">
          <p>
            Lowest point: <span className="num text-ink">{cents(lowest)}</span> in {monthLong(lowestMonth)}.
          </p>
          <p>
            Money in grows <span className="num text-ink">{ppm(revRate)}</span> a month on this case.
          </p>
          <p>
            Money out moves <span className="num text-ink">{ppm(costRate)}</span> a month.
          </p>
        </div>
        <div className="mt-sm">
          <MathReveal
            lines={[
              'Each month: ending cash = last month’s ending cash + money in − money out',
              'Growth rates come from your last 3 months (Base), the better of 6 or 24 months (Best) and the worse (Worst)',
              'Growth is capped at 20% a month for months 1–12 and 10% for months 13–24',
            ]}
          />
        </div>
        {!hasRunFacts(run) && (
          <div className="mt-md">
            <NotReadyYet title="The “3 months of runway” line">
              The warning line on the chart arrives once your numbers carry your average burn.
            </NotReadyYet>
          </div>
        )}
      </section>

      <section data-nova="fc-table" className="panel mt-xl overflow-x-auto p-lg">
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
              const late = i >= 12;
              return (
                <tr key={r.period} className={clsx(late && 'text-ink-2')}>
                  <td className="num">{monthLong(r.period)}</td>
                  <td className="num text-right">{cents(inflow[i]?.value)}</td>
                  <td className="num text-right">{cents(outflow[i]?.value)}</td>
                  <td className="num text-right">{cents(net[i]?.value)}</td>
                  <td className={clsx('num text-right', (r.value ?? 0) < 0 && 'text-bad')}>
                    {cents(r.value)}
                  </td>
                  <td className="text-right">
                    {late && <HonestBadge state="estimated" />}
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
          “Estimated” marks months 13–24, where the forecast is less sure. “Growth capped” means the history
          grew faster than the cap allows.
        </p>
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
