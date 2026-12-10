'use client';
/**
 * Spending (S2.2.5): where the money goes. Added to Nova's pages on Arnav's word ("Nova's + Revenue,
 * Spending"). With the study's pieces: the insight card (S2.6.5), the P&L statement table (S2.6.7) and the
 * "AI and cloud spend" panel (S2.6.9). Every figure is a run value.
 *
 * The redesign, step 4 (8 Dec 2026): the month's river of money leads, then the step from one month to the next.
 * The burn clock (from the Visual Lab, 10 Dec 2026) follows the hundred dots.
 */
import { useSearchParams } from 'next/navigation';
import {
  Figures,
  InsightCard,
  PageHeader,
  StatementTable,
  bp,
  cents,
  monthLong,
  monthShort,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { Bridge, HundredDots, Spark, type Slice } from '@/components/charts/charts';
import { BurnClockCard } from '@/components/charts/lab/lab-cards';
import { River } from '@/components/charts/river';
import { Smoke } from '@/components/look/smoke';
import { DrillFigure } from '@/components/nova/drill/drill';
import { NotReadyYet } from '@/components/nova/not-ready';
import { Words } from '@/components/nova/words';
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
  const month = monthLong(lastMonth);
  const total = v.total.value;
  /** The biggest payees of the month, and everyone else. */
  const biggest = (n: number): Slice[] => [
    ...v.vendors.slice(0, n).map((x) => ({ name: x.label, cents: x.figure.value })),
    ...(v.moreVendors || v.vendors.length > n ? [{ name: 'Everyone else', cents: null }] : []),
  ];
  const drawn = total !== null && total > 0 && v.vendors.length > 0;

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
    <div className="stack">
      <PageHeader
        title="Where the money goes"
        sub={
          <Figures
            text={`${
              total === null
                ? ''
                : `You spent ${cents(total)} in ${month}${
                    insight &&
                    insight.period === lastMonth &&
                    insight.change !== 0 &&
                    insight.change_bp !== null
                      ? `, ${bp(Math.abs(insight.change_bp))} ${insight.change > 0 ? 'more' : 'less'} than in ${monthLong(insight.previous_period)}`
                      : ''
                  }. `
            }Spending from your books, by vendor and by category.`}
          />
        }
      />

      {drawn && v.springs.length > 0 && (
        <section data-nova="river" className="panel deep plasma card" style={{ ['--smoke' as string]: 0.35 }}>
          <Smoke />
          <h2>The river of money, {month}</h2>
          <p className="sub">
            {v.springs.length > 1
              ? 'What paid for the month on the left, who it went to on the right.'
              : 'Who the month’s spending went to.'}
          </p>
          <div className="mt-sm">
            <River
              from={v.springs}
              to={biggest(7)}
              total={total}
              label={`Spending in ${month}: where the money came from and who it went to`}
            />
          </div>
        </section>
      )}

      <div
        className="row"
        style={insight && drawn ? { ['--c' as string]: 'minmax(0,1.5fr) minmax(0,1fr)' } : {}}
      >
        {insight ? (
          <div className="panel thin flex flex-col">
            <InsightCard insight={insight} nova="insight-spending" />
            <div className="flex flex-1 flex-col px-lg pb-lg">
              <Bridge
                from={{ name: monthShort(insight.previous_period), cents: insight.previous_total }}
                to={{ name: monthShort(insight.period), cents: insight.total }}
                steps={[
                  ...insight.movers.map((m) => ({
                    name: m.name,
                    change: m.change,
                    isNew: m.change_bp === null,
                  })),
                  { name: 'Others', change: null },
                ]}
                label={`From ${monthLong(insight.previous_period)} to ${monthLong(insight.period)}: each step is one payee’s change`}
              />
            </div>
          </div>
        ) : (
          <NotReadyYet title="What moved spending" as="h2">
            The vendors and categories that moved spending the most, in plain sentences, arrive with your next
            numbers.
          </NotReadyYet>
        )}
        {drawn && (
          <section data-nova="hundred" className="panel card">
            <h2>If {month} were a hundred dots</h2>
            <p className="sub">Each dot is the same share of the month’s spending, coloured by who got it.</p>
            <HundredDots
              slices={biggest(5)}
              total={total}
              label="One hundred dots, coloured by who was paid"
            />
            <ul className="legend mt-auto">
              {biggest(5).map((x, i) => (
                <li key={x.name}>
                  <i aria-hidden="true" style={{ ['--k' as string]: `var(--p${i})` }} />
                  <span className="min-w-0 break-words">{x.name}</span>
                  {x.cents !== null && <b className="num">{cents(x.cents)}</b>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* The Visual Lab's burn clock (Arnav, 10 Dec 2026: "Burn clock --> Spend"), under the hundred dots: both
          show one month's spending. */}
      <BurnClockCard />

      {/* Polish item 11: this page's own insights, in the Key insights' shape. */}
      <InsightsSection
        nova="spending-insights"
        title="What this means"
        sub="What happened, why it matters, and what to do next."
        insights={pageInsights(run, 'spending', rateDigits)}
      />
      <div className="row" style={{ ['--c' as string]: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
        <section id="top-vendors" data-slot="top-vendors" className="panel card scroll-mt-[80px]">
          <h2>Top vendors</h2>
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
        <section data-nova="ai-cloud" className="panel card self-start">
          <h2>AI and cloud spend</h2>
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
                    <Spark values={v.amounts} h={34} className="w-[90px]" />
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

      <div>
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
      <Words
        words={[
          ['Income', 'Money earned in the month, whether or not it has arrived yet.'],
          [
            'Cost of goods sold',
            'What it cost to deliver the product itself, like hosting a customer’s data.',
          ],
          ['Expenses', 'Everything else it costs to run the company: people, ads, rent.'],
          ['Net income', 'Income minus all costs. Below zero means the month lost money.'],
        ]}
      />
    </div>
  );
}
