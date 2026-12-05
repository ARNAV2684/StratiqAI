'use client';
/**
 * Spending (S2.2.5): where the money goes. Added to Nova's pages on Arnav's word ("Nova's + Revenue,
 * Spending"). With the study's pieces: the insight card (S2.6.5), the P&L statement table (S2.6.7) and the
 * "AI and cloud spend" panel (S2.6.9). Every figure is a run value.
 */
import { useSearchParams } from 'next/navigation';
import {
  InsightCard,
  PageHeader,
  Sparkline,
  StatementTable,
  cents,
  monthLong,
  monthShort,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { DrillFigure } from '@/components/nova/drill/drill';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { InsightsSection } from '@/components/nova/insights/key-insights';
import { pageInsights } from '@/lib/insights/key-insights';
import { spendingView } from '@/lib/rooms/spending';
import { parseView, rangeMonths } from '@/lib/shell/date-range';

export function Spending() {
  const run = useRun();
  const view = parseView(useSearchParams());
  const v = spendingView(run, view);
  const lastMonth = rangeMonths(view.range, run.company.data_as_of).to;
  // S9 piece G: a real run carries the engine's saved insight and AI and cloud rows too (S9.6.3, S9.6.7).
  const insight = run.facts.insights.find((i) => i.area === 'spending');
  const [rateDigits] = useRateDigits();

  usePageBriefing(
    'spending',
    !insight
      ? []
      : [
          {
            anchor: 'insight-spending',
            text: `In ${monthLong(insight.period)} we spent ${cents(Math.abs(insight.change), { compact: true })} ${insight.change < 0 ? 'less' : 'more'} than in ${monthLong(insight.previous_period)}. Here's where it moved.`,
          },
        ],
  );

  return (
    <div>
      <PageHeader
        title="Where the money goes"
        sub="Spending from your books, by vendor and by category. Months are complete months from QuickBooks."
      />
      <div className="panels lg:grid-cols-2">
        {insight ? (
          <InsightCard insight={insight} nova="insight-spending" />
        ) : (
          <div className="p-lg">
            <NotReadyYet title="What moved spending" as="h2">
              The vendors and categories that moved spending the most, in plain sentences, arrive with your
              next numbers.
            </NotReadyYet>
          </div>
        )}
        <section data-nova="ai-cloud" className="flex flex-col p-lg">
          <h2 className="text-lg">AI and cloud spend</h2>
          <p className="mt-2xs text-sm text-muted">
            OpenAI, Anthropic, AWS, Google Cloud, Azure and similar vendors, grouped month over month.
          </p>
          {run.facts.ai_cloud_spend.length === 0 ? (
            // Arnav, 2 Dec 2026: "Say "none found"", so the founder knows we looked.
            <p className="mt-md text-sm text-ink-2">No AI or cloud vendors found in your books this month.</p>
          ) : (
            <ul className="mt-md divide-y divide-rule">
              {run.facts.ai_cloud_spend.map((v) => (
                <li key={v.vendor} className="flex items-center justify-between gap-sm py-xs">
                  <span>
                    <span className="block text-sm text-ink">{v.vendor}</span>
                    <span className="block text-xs text-muted">{v.group === 'ai' ? 'AI' : 'Cloud'}</span>
                  </span>
                  <span className="flex items-center gap-sm">
                    <Sparkline data={v.amounts} />
                    <span className="num text-sm text-ink">{cents(v.amounts.at(-1) ?? null)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-auto pt-md text-xs text-muted">
            A vendor view only: treating AI spend as a cost of revenue comes right after V1.
          </p>
        </section>
      </div>
      {/* Polish item 11: this page's own insights, in the Key insights' shape. */}
      <InsightsSection
        nova="spending-insights"
        title="What this means"
        sub="What happened, why it matters, and what to do next."
        insights={pageInsights(run, 'spending', rateDigits)}
      />
      <div className="mt-xl">
        <StatementTable
          title="Profit and loss"
          months={v.months}
          rows={v.rows}
          followView
          compareMonth={v.compareMonth}
          drill={(metric, month, label, cell) => (
            <DrillFigure metric={metric} period={month} label={`${label}, ${monthLong(month)}`}>
              {cell}
            </DrillFigure>
          )}
        />
      </div>
      <section id="top-vendors" data-slot="top-vendors" className="panel mt-xl scroll-mt-[80px] p-lg">
        <h2 className="text-lg">Top vendors</h2>
        <p className="mt-2xs text-sm text-muted">
          The biggest vendors in {monthLong(lastMonth)}, from your books.
          {v.compareMonth ? ` Beside each: ${monthLong(v.compareMonth)}.` : ''}
        </p>
        {v.vendors.length === 0 ? (
          <p className="mt-md text-sm text-ink-2">No vendors in your books for this month.</p>
        ) : (
          <ol className="mt-sm divide-y divide-rule">
            {v.vendors.map((x) => (
              <li key={x.key} className="flex items-center justify-between gap-sm py-xs text-sm">
                <span className="flex min-w-0 items-center gap-sm">
                  <span
                    aria-hidden="true"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper-3 text-xs font-medium text-ink-2"
                  >
                    {x.initials}
                  </span>
                  <span className="truncate text-ink">{x.label}</span>
                </span>
                <span className="flex items-baseline gap-sm">
                  {x.previous && (
                    <span className="text-xs text-muted">
                      {monthShort(x.previous.period)}:{' '}
                      <span className="num">
                        <DrillFigure
                          metric={x.previous.metric}
                          period={x.previous.period}
                          label={`${x.label}, ${monthLong(x.previous.period)}`}
                        >
                          {cents(x.previous.value)}
                        </DrillFigure>
                      </span>
                    </span>
                  )}
                  <span className="num text-ink">
                    <DrillFigure
                      metric={x.figure.metric}
                      period={x.figure.period}
                      label={`${x.label}, ${monthLong(x.figure.period)}`}
                    >
                      {cents(x.figure.value)}
                    </DrillFigure>
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
