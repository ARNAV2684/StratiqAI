'use client';
/**
 * Revenue (S2.2.5): recurring revenue from Stripe. Added to Nova's pages on Arnav's word ("Nova's +
 * Revenue, Spending"). MRR over time, how it moved, each customer, and the revenue insight (S2.6.5). The
 * current month is open, so its figures are in italics (S2.6.1). Every figure is a run value.
 */
import { findResult, keyedResults, seriesOf } from '@stratiq/mock-run';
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
import { hasRunFacts } from '@/lib/run/company-run';

const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };

export function Revenue() {
  const run = useRun();
  const mrr = seriesOf(run, 'mrr');
  const insight = hasRunFacts(run) ? run.facts.insights.find((i) => i.area === 'revenue') : undefined;
  const tile = hasRunFacts(run) ? run.facts.tiles.mrr : undefined;
  const nov = keyedResults(run, 'mrr_by_customer', '2026-11');
  const oct = keyedResults(run, 'mrr_by_customer', '2026-10');
  const novBy = new Map(nov.map((c) => [c.key, c.row.value]));
  const moves = ['new_mrr', 'expansion_mrr', 'contraction_mrr', 'churned_mrr'] as const;
  const moveLabel = {
    new_mrr: 'New',
    expansion_mrr: 'Upgrades',
    contraction_mrr: 'Downgrades',
    churned_mrr: 'Cancelled',
  };

  usePageBriefing(
    'revenue',
    !insight
      ? []
      : [
          {
            anchor: 'insight-revenue',
            mood: 'alert',
            text: `MRR is ${cents(findResult(run, 'mrr', '2026-11')?.value, { compact: true })} so far in November. ${insight.movers.map((m) => m.name).join(' and ')} cancelled on the 16th, and that's ${cents(Math.abs(insight.change))} a month. Everyone else renewed.`,
          },
        ],
  );

  return (
    <div>
      <PageHeader
        title="Recurring revenue"
        sub="From Stripe: what customers pay you every month, and how it moved."
      />
      <div className="panels lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="p-lg">
          <h2 className="text-lg">MRR over time</h2>
          <div
            className="mt-md h-[260px]"
            role="img"
            aria-label={`MRR from ${monthLong(mrr[0]?.period)} to ${monthLong(mrr.at(-1)?.period)}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={mrr.map((r) => ({ label: monthShort(r.period), v: r.value ?? 0 }))}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <XAxis
                  dataKey="label"
                  tick={TICK}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--color-rule)' }}
                  interval="preserveStartEnd"
                  minTickGap={40}
                />
                <YAxis
                  tickFormatter={(v) => cents(Number(v), { compact: true })}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip formatter={(v) => [cents(Number(v)), 'MRR']} />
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
          <HonestNote state="open_month" reason="November isn’t closed yet, so its MRR may change." />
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
        <section className="p-lg">
          <h2 className="text-lg">How MRR moved</h2>
          <table className="table mt-md">
            <thead>
              <tr>
                <th scope="col">Movement</th>
                <th scope="col" className="text-right">
                  October
                </th>
                <th scope="col" className="text-right italic">
                  November so far
                </th>
              </tr>
            </thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m}>
                  <th scope="row" className="font-normal">
                    {moveLabel[m]}
                  </th>
                  <td className="num text-right">{cents(findResult(run, m, '2026-10')?.value)}</td>
                  <td className="num text-right italic">{cents(findResult(run, m, '2026-11')?.value)}</td>
                </tr>
              ))}
              <tr>
                <th scope="row" className="font-normal">
                  Customer churn
                </th>
                <td className="num text-right">
                  {bp(findResult(run, 'customer_churn_rate', '2026-10')?.value)}
                </td>
                <td className="num text-right italic">
                  {bp(findResult(run, 'customer_churn_rate', '2026-11')?.value)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>

      <section className="panel mt-xl overflow-x-auto p-lg">
        <h2 className="text-lg">Customers</h2>
        <p className="mt-2xs text-sm text-muted">
          <span className="num">{count(findResult(run, 'active_customers', '2026-11')?.value)}</span> paying
          today; the biggest is{' '}
          <span className="num">{bp(findResult(run, 'top_customer_concentration', '2026-10')?.value)}</span>{' '}
          of MRR.
        </p>
        <table className="table mt-md min-w-[520px]">
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col" className="text-right">
                MRR, October
              </th>
              <th scope="col" className="text-right italic">
                MRR, November so far
              </th>
            </tr>
          </thead>
          <tbody>
            {oct
              .sort((a, b) =>
                (b.row.value ?? 0) === (a.row.value ?? 0)
                  ? a.label.localeCompare(b.label) || a.key.localeCompare(b.key)
                  : (b.row.value ?? 0) > (a.row.value ?? 0)
                    ? 1
                    : -1,
              )
              .map((c) => {
                const now = novBy.get(c.key) ?? null;
                return (
                  <tr key={c.key}>
                    <th
                      scope="row"
                      className={clsx('font-normal', now === null && 'text-muted line-through')}
                    >
                      {c.label}
                    </th>
                    <td className="num text-right">{cents(c.row.value)}</td>
                    <td className={clsx('num text-right italic', now === null && 'text-bad')}>
                      {now === null ? 'Cancelled' : cents(now)}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
