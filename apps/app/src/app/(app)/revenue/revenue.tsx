'use client';
/**
 * Revenue (S2.2.5, S9.3.2): recurring revenue from Stripe, on the saved run. MRR over the range, its headline
 * figures, how it moved, plans, each customer, and why we differ from Stripe when we do. Every figure is a saved
 * value looked up in `lib/rooms/revenue.ts` (rule 6). The month under way is in italics (S2.6.1). The revenue
 * insight is a run fact (S8.8). The redesign, step 4 (8 Dec 2026): every customer as a bubble leads. MRR sits beside last month's, or any saved month's (`MrrCompare`, 8 Dec 2026). Customer layers
 * (from the Visual Lab, 10 Dec 2026) come before the customers' table.
 */
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Figures,
  HonestNote,
  InsightCard,
  PageHeader,
  StatusChip,
  bp,
  cents,
  count,
  monthLong,
  monthShort,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { Bubbles } from '@/components/charts/bubbles';
import { CustomerLayersCard } from '@/components/charts/lab/lab-cards';
import { MonthLollipops, PlanColumns } from '@/components/charts/charts';
import { Smoke } from '@/components/look/smoke';
import { NotReadyYet } from '@/components/nova/not-ready';
import { Words } from '@/components/nova/words';
import { useRun } from '@/components/nova/run-context';
import { DrillFigure, DrillSaved as Drill } from '@/components/nova/drill/drill';
import { figureText } from '@/components/nova/home/home-card';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { InsightsSection } from '@/components/nova/insights/key-insights';
import { pageInsights } from '@/lib/insights/key-insights';
import { revenueView, type RevenueColumn, type RevenueView } from '@/lib/rooms/revenue';
import { MrrCompare } from './mrr-compare';
import { hasRunFacts } from '@/lib/run/company-run';
import { parseView, rangeMonths } from '@/lib/shell/date-range';

const ColumnHead = ({ c }: { c: RevenueColumn }) => (
  <th scope="col" className={clsx('text-right', c.kind === 'open' && 'italic')}>
    {c.label}
  </th>
);

/** How many customers the table opens with. */
const CUSTOMERS_SHOWN = 8;

const sinceWords = (c: { since: string; orEarlier: boolean }) =>
  `${monthLong(c.since)}${c.orEarlier ? ' or earlier' : ''}`;

/** Every customer paying in the range's last month, as a bubble; or only the ones who joined in it. */
function EveryCustomer({ v }: { v: RevenueView }) {
  const [newOnly, setNewOnly] = useState(false);
  const month = v.mrr.period;
  const at = v.columns.findIndex((c) => c.period === month);
  const joined = (c: { since: string; orEarlier: boolean }) => c.since === month && !c.orEarlier;
  const bubbles = v.customers.flatMap((c) => {
    const paid = c.values[at]?.value ?? 0;
    return paid > 0
      ? [
          {
            key: c.key,
            name: c.label,
            cents: paid,
            since: `Customer since ${sinceWords(c)}`,
            faded: newOnly && !joined(c),
          },
        ]
      : [];
  });
  const added = v.movements.find((m) => m.label === 'New MRR')?.values[at];
  if (bubbles.length === 0) return null;
  return (
    <section data-nova="every-customer" className="panel deep plasma card">
      <Smoke />
      <div className="card-h">
        <h2>Every customer you have</h2>
        {v.customers.some(joined) && (
          <div className="flex flex-wrap gap-xs" role="group" aria-label="Show">
            <button type="button" className="pick" aria-pressed={!newOnly} onClick={() => setNewOnly(false)}>
              Everyone
            </button>
            <button type="button" className="pick" aria-pressed={newOnly} onClick={() => setNewOnly(true)}>
              Joined in {monthLong(month)}
              {added?.value ? <span className="num">{cents(added.value, { sign: true })}</span> : null}
            </button>
          </div>
        )}
      </div>
      <p className="sub">A bubble is a customer, sized by what they pay each month. Point at one.</p>
      <div className="mt-sm">
        <Bubbles bubbles={bubbles} label="Every customer as a bubble, sized by what they pay each month" />
      </div>
    </section>
  );
}

export function Revenue() {
  const [rateDigits] = useRateDigits();
  const run = useRun();
  const view = parseView(useSearchParams());
  const v = revenueView(run, view);
  const range = rangeMonths(view.range, run.company.data_as_of);
  const open = v.columns.find((c) => c.kind === 'open');
  const [allCustomers, setAllCustomers] = useState(false);
  const grew = v.growth.figure.value;
  const insight = hasRunFacts(run) ? run.facts.insights.find((i) => i.area === 'revenue') : undefined;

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
    <div className="stack">
      <PageHeader
        title="Recurring revenue"
        sub={
          v.mrr.value === null ? (
            'From Stripe: what customers pay you every month, and how it moved.'
          ) : (
            <Figures
              text={`${cents(v.mrr.value)} a month from ${count(v.activeCustomers.value)} customers${
                grew === null
                  ? ''
                  : grew === 0
                    ? `, no change in ${monthLong(v.mrr.period)}`
                    : `, ${grew > 0 ? 'up' : 'down'} ${bp(Math.abs(grew))} in ${monthLong(v.mrr.period)}`
              }. From Stripe.`}
            />
          )
        }
      />

      <EveryCustomer v={v} />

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

      <Words
        words={[
          ['MRR', 'Monthly recurring revenue: what customers pay you every month on their plans.'],
          ['ARR', 'Annual recurring revenue: MRR × 12, the yearly pace.'],
          ['Churn', 'Customers, or MRR, that left during the month.'],
          ['Top customer concentration', 'How much of your MRR one customer pays. Lower is safer.'],
        ]}
      />

      {/* Polish item 11: this page's own insights, in the Key insights' shape. */}
      <InsightsSection
        nova="revenue-insights"
        title="What this means"
        sub="What happened, why it matters, and what to do next."
        insights={pageInsights(run, 'revenue', rateDigits)}
      />

      <div className="row" style={{ ['--c' as string]: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
        <section data-slot="plans" className="panel thin card">
          <h2>MRR by plan</h2>
          <p className="sub mb-sm">Each month’s MRR, a colour a plan.</p>
          <PlanColumns
            months={v.chart.months}
            totals={v.chart.mrr}
            plans={v.chart.plans}
            label={`MRR by plan from ${monthLong(v.chart.months[0])} to ${monthLong(v.chart.months.at(-1))}`}
          />
          <h3 className="mt-md text-md">Plan mix, {monthLong(range.to)}</h3>
          <ul className="divide-y divide-rule">
            {v.plans.map((p, i) => (
              <li key={p.key} className="flex justify-between gap-sm py-xs text-sm">
                <span className="flex items-center gap-xs text-ink">
                  <i
                    aria-hidden="true"
                    className="h-[10px] w-[10px] rounded-[3px]"
                    style={{ background: `var(--q${Math.min(i, 4)})` }}
                  />
                  {p.label}
                </span>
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
          {open && (
            <HonestNote
              state="open_month"
              reason={`${monthLong(open.period)} isn’t closed yet, so its MRR may change.`}
            />
          )}
        </section>
        <div className="grid content-start gap-[18px]">
          <section data-slot="added" className="panel card">
            <h2>What each month added</h2>
            <p className="sub mb-sm">New customers’ MRR, month by month.</p>
            <MonthLollipops months={v.chart.added} label="New MRR added each month" />
          </section>
          <div className="panel">
            <MrrCompare now={v.mrr} months={v.mrrMonths} />
          </div>
        </div>
      </div>

      <section data-slot="stripe-gap" className="panel p-lg">
        <div className="flex flex-wrap items-center gap-sm">
          <h2 className="text-lg">Our MRR and Stripe’s</h2>
          {!v.stripe.differs && <StatusChip tone="gain">Matches</StatusChip>}
        </div>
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

      <div className="panels lg:grid-cols-2">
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

      {/* The Visual Lab's customer layers (Arnav, 10 Dec 2026: "Customer layers --> Revenue"). */}
      <CustomerLayersCard />

      <section id="revenue-customers" className="panel card scroll-mt-[80px]">
        <div className="card-h">
          <h2>Customers</h2>
          {v.customers.length > CUSTOMERS_SHOWN && (
            <button type="button" className="link text-sm" onClick={() => setAllCustomers((x) => !x)}>
              {allCustomers ? 'Show fewer customers' : 'Show all customers'}
            </button>
          )}
        </div>
        <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Customers">
          <table className="table mt-sm min-w-[520px]">
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col">Since</th>
                {v.columns.map((c) => (
                  <ColumnHead key={c.period} c={c} />
                ))}
              </tr>
            </thead>
            <tbody>
              {(allCustomers ? v.customers : v.customers.slice(0, CUSTOMERS_SHOWN)).map((c) => (
                <tr key={c.key}>
                  <th scope="row" className={clsx('font-normal', c.cancelled && 'text-muted line-through')}>
                    {c.label}
                    {!c.orEarlier && c.since >= range.to && !c.cancelled && (
                      <span className="ml-xs inline-block">
                        <StatusChip tone="gain">New</StatusChip>
                      </span>
                    )}
                  </th>
                  <td className="text-muted">{sinceWords(c)}</td>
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
        </div>
      </section>
    </div>
  );
}
