'use client';
/**
 * Spending (S2.2.5): where the money goes. Added to Nova's pages on Arnav's word ("Nova's + Revenue,
 * Spending"). With the study's pieces: the insight card (S2.6.5), the P&L statement table (S2.6.7) and the
 * "AI and cloud spend" panel (S2.6.9). Every figure is a run value.
 */
import { seriesOf, type SavedRun } from '@stratiq/mock-run';
import {
  InsightCard,
  PageHeader,
  Sparkline,
  StatementTable,
  cents,
  monthLong,
  usePageBriefing,
  type StatementRow,
} from '@stratiq/ui/nova';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';

function monthsOf(run: SavedRun) {
  return seriesOf(run, 'expenses').map((r) => r.period);
}

function line(run: SavedRun, metric: string, months: string[]): (number | null)[] {
  const s = new Map(seriesOf(run, metric).map((r) => [r.period, r.value]));
  return months.map((m) => s.get(m) ?? null);
}

function statement(run: SavedRun, months: string[]): StatementRow[] {
  // Each category is its own row under Expenses, filed under its account's ID and shown by its label; a
  // group's total is the run's own `expenses` figure, never a sum.
  const categories = [
    ...new Map(
      run.results
        .filter((r) => r.metric.startsWith('expense_by_category:'))
        .map((r) => [r.metric, r.label] as const),
    ),
  ].sort(([, a], [, b]) => (a < b ? -1 : a > b ? 1 : 0));
  const expenseRows: StatementRow[] = categories.map(([metric, name]) => ({
    label: name.replace(':', ': '),
    values: line(run, metric, months),
  }));
  return [
    { label: 'Income', values: line(run, 'income', months), total: true },
    { label: 'Cost of goods sold', values: line(run, 'cogs', months) },
    { label: 'Expenses', values: line(run, 'expenses', months), total: true, children: expenseRows },
    { label: 'Other income', values: line(run, 'other_income', months) },
    { label: 'Other expenses', values: line(run, 'other_expenses', months) },
    { label: 'Net income', values: line(run, 'net_income', months), total: true },
  ];
}

export function Spending() {
  const run = useRun();
  const months = monthsOf(run);
  const hasFacts = hasRunFacts(run);
  const insight = hasFacts ? run.facts.insights.find((i) => i.area === 'spending') : undefined;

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
          {!hasFacts ? (
            <div className="mt-md">
              <NotReadyYet title="Your AI and cloud vendors" as="h3">
                Each AI and cloud vendor, month by month, arrives with your next numbers.
              </NotReadyYet>
            </div>
          ) : run.facts.ai_cloud_spend.length === 0 ? (
            <p className="mt-md text-sm text-ink-2">No AI or cloud vendors in your books yet.</p>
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
      <div className="mt-xl">
        <StatementTable title="Profit and loss" months={months} rows={statement(run, months)} />
      </div>
    </div>
  );
}
