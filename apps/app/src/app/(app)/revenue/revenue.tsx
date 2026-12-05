'use client';
/**
 * Revenue (S2.2.5, S9.3.2): recurring revenue from Stripe, on the saved run. MRR over the range, its headline
 * figures, how it moved, plans, each customer, and why we differ from Stripe when we do. Every figure is a saved
 * value looked up in `lib/rooms/revenue.ts` (rule 6). The month under way is in italics (S2.6.1). The revenue
 * insight and the MRR tile against last month are run facts (S8.8), wired in chunk G.
 */
import { useSearchParams } from 'next/navigation';
import { seriesOf } from '@stratiq/mock-run';
import {
  HonestNote,
  InsightCard,
  MetricTile,
  PageHeader,
  bp,
  cents,
  count,
  monthLong,
  monthShort,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, clsx } from '@stratiq/ui/nova/kit';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { DrillFigure, DrillSaved as Drill } from '@/components/nova/drill/drill';
import { figureText } from '@/components/nova/home/home-card';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { InsightsSection } from '@/components/nova/insights/key-insights';
import { pageInsights } from '@/lib/insights/key-insights';
import { revenueView, type RevenueColumn } from '@/lib/rooms/revenue';
import { hasRunFacts } from '@/lib/run/company-run';
import { parseView, rangeMonths } from '@/lib/shell/date-range';

const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };

const ColumnHead = ({ c }: { c: RevenueColumn }) => (
  <th scope="col" className={clsx('text-right', c.kind === 'open' && 'italic')}>
    {c.label}
  </th>
);

export function Revenue() {
  const [rateDigits] = useRateDigits();
  const run = useRun();
  const view = parseView(useSearchParams());
  const v = revenueView(run, view);
  const range = rangeMonths(view.range, run.company.data_as_of);
  const open = v.columns.find((c) => c.kind === 'open');
  const mrr = seriesOf(run, 'mrr').filter(
    (r) => r.period >= range.from && r.period <= (open?.period ?? range.to),
  );
  const insight = hasRunFacts(run) ? run.facts.insights.find((i) => i.area === 'revenue') : undefined;
  const tile = hasRunFacts(run) ? run.facts.tiles.mrr : undefined;

  usePageBriefing(
    'revenue',
    !insight
      ? []
      : [
          {
            anchor: 'insight-revenue',
            mood: 'alert',
            text: `MRR is ${cents(v.stripe.ours, { compact: true })}${open ? ' so far this month' : ''}. ${insight.movers.map((m) => m.name).join(' and ')} cancelled on the 16th, and that's ${cents(Math.abs(insight.change))} a month. Everyone else renewed.`,
          },
        ],
  );

  return (
    <div>
      <PageHeader
        title="Recurring revenue"
        sub="From Stripe: what customers pay you every month, and how it moved."
      />

      <div className="panels sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {(
          [
            ['MRR', v.mrr, figureText(v.mrr, rateDigits), monthLong(v.mrr.period)],
            [
              'MRR growth',
              v.growth.figure,
              figureText(v.growth.figure, rateDigits),
              v.growth.previous?.kind === 'figure' ? (
                <>
                  {monthLong(v.growth.figure.period)} · {monthShort(v.growth.previous.figure.period)}:{' '}
                  <span className="num">{figureText(v.growth.previous.figure, rateDigits)}</span>
                </>
              ) : v.growth.previous?.kind === 'none' ? (
                `${monthLong(v.growth.figure.period)} · ${v.growth.previous.note}`
              ) : (
                `${monthLong(v.growth.figure.period)}, on the month before`
              ),
            ],
            ['ARR', v.arr, figureText(v.arr, rateDigits), 'MRR × 12'],
            [
              'Active subscribers',
              v.activeCustomers,
              count(v.activeCustomers.value),
              monthLong(v.activeCustomers.period),
            ],
            [
              'Top customer concentration',
              v.topCustomerShare,
              bp(v.topCustomerShare.value),
              'Your biggest customer’s share of MRR',
            ],
          ] as const
        ).map(([label, f, value, sub]) => (
          <div key={label} className="p-lg">
            <div className="label">{label}</div>
            <div className="num mt-xs text-2xl tracking-[-0.03em] text-ink">
              <Drill f={f} label={`${label}, ${monthLong(f.period)}`}>
                {value}
              </Drill>
            </div>
            <div className="text-xs text-muted">{sub}</div>
          </div>
        ))}
      </div>

      {/* Polish item 11: this page's own insights, in the Key insights' shape. */}
      <InsightsSection
        nova="revenue-insights"
        title="What this means"
        sub="What happened, why it matters, and what to do next."
        insights={pageInsights(run, 'revenue', rateDigits)}
      />

      <div className="panels mt-xl lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="p-lg">
          <h2 className="text-lg">MRR over time</h2>
          <div
            className="mt-md h-[260px]"
            role="img"
            aria-label={`MRR from ${monthLong(mrr[0]?.period)} to ${monthLong(mrr.at(-1)?.period)}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={mrr.flatMap((r) =>
                  r.value === null ? [] : [{ label: monthShort(r.period), v: r.value }],
                )}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <XAxis
                  dataKey="label"
                  tick={TICK}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--color-rule)' }}
                  interval="preserveStartEnd"
                  minTickGap={40}
                  tickMargin={8}
                />
                <YAxis
                  tickFormatter={(x) => cents(Number(x), { compact: true })}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip formatter={(x) => [cents(Number(x)), 'MRR']} />
                <Area
                  type="stepAfter"
                  dataKey="v"
                  stroke="var(--color-cool)"
                  strokeWidth={2}
                  fill="var(--color-cool)"
                  fillOpacity={0.08}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {open && (
            <HonestNote
              state="open_month"
              reason={`${monthLong(open.period)} isn’t closed yet, so its MRR may change.`}
            />
          )}
        </section>
        {tile ? (
          <MetricTile tile={tile} />
        ) : (
          <div className="p-lg">
            <NotReadyYet title="MRR against last month" as="h2">
              This month’s MRR beside last month’s, with the change, arrives with your next numbers.
            </NotReadyYet>
          </div>
        )}
      </div>

      <section data-slot="stripe-gap" className="panel mt-xl p-lg">
        <h2 className="text-lg">Our MRR and Stripe’s</h2>
        {!v.stripe.differs ? (
          <p className="mt-2xs text-sm text-ink-2">
            Today our MRR and Stripe’s agree:{' '}
            <span className="num">
              <DrillFigure metric="mrr" period={v.stripe.oursPeriod} label="Our MRR, today">
                {cents(v.stripe.ours)}
              </DrillFigure>
            </span>
            .
          </p>
        ) : (
          <>
            <p className="mt-2xs text-sm text-ink-2">
              Stripe shows{' '}
              <span className="num">
                <DrillFigure metric="stripe_style_mrr" period="as-of" label="Stripe’s MRR, today">
                  {cents(v.stripe.stripe)}
                </DrillFigure>
              </span>{' '}
              of MRR and we show{' '}
              <span className="num">
                <DrillFigure metric="mrr" period={v.stripe.oursPeriod} label="Our MRR, today">
                  {cents(v.stripe.ours)}
                </DrillFigure>
              </span>
              : Stripe’s figure is{' '}
              {/* The saved gap is Stripe minus ours (rules.md §12); its size is shown with the word for its sign. */}
              <span className="num">
                <DrillFigure metric="stripe_mrr_gap" period="as-of" label="The gap with Stripe, today">
                  {cents(Math.abs(v.stripe.gap ?? 0))}
                </DrillFigure>
              </span>{' '}
              {(v.stripe.gap ?? 0) > 0 ? 'higher' : 'lower'}. Each reason, as Stripe’s figure minus ours:
            </p>
            <ul className="mt-sm divide-y divide-rule">
              {v.stripe.reasons.map((r) => (
                <li key={r.key} className="flex justify-between gap-sm py-xs text-sm">
                  <span>
                    <span className="text-ink">{r.customer}</span>{' '}
                    <span className="text-muted">· {r.reason}</span>
                  </span>
                  <span className="num text-ink-2">
                    <DrillFigure metric={r.key} period="as-of" label={`${r.customer}, ${r.reason}`}>
                      {cents(r.cents, { sign: true })}
                    </DrillFigure>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-sm text-xs text-muted">
              We count what customers are actually invoiced; Stripe counts what their plans say today.
            </p>
          </>
        )}
      </section>

      <div className="panels mt-xl lg:grid-cols-2">
        {insight ? (
          <InsightCard insight={insight} nova="insight-revenue" />
        ) : (
          <div className="p-lg">
            <NotReadyYet title="What moved revenue" as="h2">
              The customers who moved MRR the most, in plain sentences, arrive with your next numbers.
            </NotReadyYet>
          </div>
        )}
        {/* `relative`: the number buttons' hidden labels stay in this sliding box at phone width (S9.5.2).
            The keyboard can reach and scroll it, and it has a name (S9.5.3). */}
        <section
          id="revenue-movements"
          className="relative scroll-mt-[80px] overflow-x-auto p-lg"
          tabIndex={0}
          aria-label="How MRR moved"
        >
          <h2 className="text-lg">How MRR moved</h2>
          <table className="table mt-md">
            <thead>
              <tr>
                <th scope="col">Movement</th>
                {v.columns.map((c) => (
                  <ColumnHead key={c.period} c={c} />
                ))}
              </tr>
            </thead>
            <tbody>
              {v.movements.map((m) => (
                <tr key={m.label}>
                  <th scope="row" className="font-normal">
                    {m.label}
                  </th>
                  {m.values.map((f, i) => (
                    <td
                      key={f.period}
                      className={clsx('num text-right', v.columns[i]?.kind === 'open' && 'italic')}
                    >
                      <Drill f={f} label={`${m.label}, ${v.columns[i]?.label ?? ''}`}>
                        {f.unit === 'bp' ? bp(f.value) : cents(f.value)}
                      </Drill>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {v.compareNote && <p className="mt-sm text-xs text-muted">{v.compareNote}</p>}
        </section>
      </div>

      <section data-slot="plans" className="panel mt-xl p-lg">
        <h2 className="text-lg">Plan mix</h2>
        <p className="mt-2xs text-sm text-muted">MRR by plan, {monthLong(range.to)}.</p>
        <ul className="mt-sm divide-y divide-rule">
          {v.plans.map((p) => (
            <li key={p.key} className="flex justify-between gap-sm py-xs text-sm">
              <span className="text-ink">{p.label}</span>
              <span className="flex items-baseline gap-sm">
                {p.previous && (
                  <span className="text-xs text-muted">
                    {monthShort(p.previous.period)}:{' '}
                    <span className="num">
                      <Drill f={p.previous} label={`${p.label}, ${monthLong(p.previous.period)}`}>
                        {figureText(p.previous, rateDigits)}
                      </Drill>
                    </span>
                  </span>
                )}
                <span className="num text-ink-2">
                  <Drill f={p.figure} label={`${p.label}, ${monthLong(p.figure.period)}`}>
                    {figureText(p.figure, rateDigits)}
                  </Drill>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="revenue-customers"
        className="panel mt-xl scroll-mt-[80px] overflow-x-auto p-lg"
        tabIndex={0}
        aria-label="Customers"
      >
        <h2 className="text-lg">Customers</h2>
        <table className="table mt-md min-w-[520px]">
          <thead>
            <tr>
              <th scope="col">Customer</th>
              {v.columns.map((c) => (
                <ColumnHead key={c.period} c={c} />
              ))}
            </tr>
          </thead>
          <tbody>
            {v.customers.map((c) => (
              <tr key={c.key}>
                <th scope="row" className={clsx('font-normal', c.cancelled && 'text-muted line-through')}>
                  {c.label}
                </th>
                {c.values.map((f, i) => {
                  const isOpen = v.columns[i]?.kind === 'open';
                  return (
                    <td
                      key={f.period}
                      className={clsx(
                        'num text-right',
                        isOpen && 'italic',
                        isOpen && c.cancelled && 'text-bad',
                      )}
                    >
                      {isOpen && c.cancelled ? (
                        'Cancelled'
                      ) : (
                        <Drill f={f} label={`${c.label}, ${v.columns[i]?.label ?? ''}`}>
                          {cents(f.value)}
                        </Drill>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
