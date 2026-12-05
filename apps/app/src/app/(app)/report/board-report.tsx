'use client';
/**
 * Board Report (S2.2.5, S2.8.3), from Nova's: a monthly investor update drafted from the latest run, set on
 * paper in both modes so it prints cleanly. Plan vs actual ("We said $165K; we spent $178K") needs a saved
 * plan, so it is shown as arriving later, with the share link and data room (after V1).
 */
import { useRef, type ReactNode } from 'react';
import { AS_OF, findResult } from '@stratiq/mock-run';
import {
  ArrivesLater,
  PageHeader,
  bp,
  cents,
  count,
  monthCount,
  monthLong,
  useNova,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { Copy, Printer } from '@stratiq/ui/nova/kit';
import { useSearchParams } from 'next/navigation';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { lastsWords } from '@/lib/format/month-words';
import { hasRunFacts } from '@/lib/run/company-run';
import { parseView, rangeMonths } from '@/lib/shell/date-range';

/** 'October' for '2026-10'. */
/** Polish item 7 (4 Dec 2026): the month with its year, "October 2026". */
const monthName = (month: string) => monthLong(month);

/** '31 October 2026' for '2026-10': the month's last day, a date, not a figure. */
function lastDayLong(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${new Date(Date.UTC(y, m, 0)).getUTCDate()} ${monthLong(month)}`;
}

/**
 * The update is written around the run's facts (what moved, and why), so a run without them (a real
 * company's until chunk G) gets an honest "not ready yet" instead of a half-written letter.
 */
export function BoardReport() {
  const run = useRun();
  if (!hasRunFacts(run))
    return (
      <div>
        <PageHeader
          title="Investor update"
          sub="Nova drafts a monthly update from your saved numbers, ready to print or copy into an email."
        />
        {/* Review fix 17 (6 Dec 2026): "Coming soon" on the Board Report. */}
        <NotReadyYet title="Your first update" as="h2" label="Coming soon">
          The board report is coming soon: an update that explains what moved and why, drafted from your saved
          numbers.
        </NotReadyYet>
      </div>
    );
  return <DraftedReport />;
}

function DraftedReport() {
  const run = useRun();
  const { toast } = useNova();
  const doc = useRef<HTMLElement>(null);
  // S9 piece F: the update is for the range's last whole month (Arnav, 1 Dec 2026: "Follow the date
  // range"); the story's months come from the insights themselves. No practice month is named in code.
  const month = rangeMonths(parseView(useSearchParams()).range, run.company.data_as_of).to;
  const name = monthName(month);
  const v = (m: string, p: string, s: '' | 'base' | 'worst' = '') => findResult(run, m, p, s)?.value ?? null;
  const spend = run.facts.insights.find((i) => i.area === 'spending')!;
  const rev = run.facts.insights.find((i) => i.area === 'revenue')!;

  const KPIS: [string, string, ReactNode][] = [
    ['MRR', cents(v('mrr', month)), name],
    ['ARR', cents(v('arr', month), { compact: true }), 'MRR × 12'],
    ['Paying customers', count(v('active_customers', month)), `at the end of ${name}`],
    ['Cash in the bank', cents(v('cash_month_end', month), { compact: true }), lastDayLong(month)],
    ['Net Cash Burn', cents(v('net_cash_burn', month), { compact: true }), name],
    [
      'Runway',
      monthCount(v('projected_runway_months_from_now', AS_OF, 'base')),
      `money runs out ${monthLong(v('projected_runway_month', AS_OF, 'base'))}`,
    ],
  ];

  usePageBriefing('report', [
    { anchor: 'report-doc', text: `Your ${name} investor update is drafted and ready to review.` },
    {
      anchor: 'report-doc',
      text: 'Every number in it comes straight from your books. Read it through, then print it or copy it into an email.',
    },
  ]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(doc.current?.innerText ?? '');
      toast('Copied as an email. Paste it into your mail app.', 'gain');
    } catch {
      toast('Your browser blocked the clipboard. Select the update and copy it instead.', 'warn');
    }
  };

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title={`${name} investor update`}
          sub="Drafted by Nova from the latest saved run. Edit anything before you send."
          right={
            <div className="flex flex-wrap gap-xs">
              <button type="button" className="btn" onClick={copy}>
                <Copy size={16} aria-hidden="true" /> Copy as email
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" /> Print or save PDF
              </button>
            </div>
          }
        />
      </div>
      <article
        ref={doc}
        data-nova="report-doc"
        className="mx-auto max-w-3xl rounded-card border border-print-rule bg-print-paper p-xl text-print-ink"
      >
        <header className="border-b border-print-rule pb-md">
          <p className="text-sm text-print-muted">Investor update from {run.company.name}</p>
          <h2 className="mt-2xs max-w-none text-2xl">{monthLong(month)}</h2>
        </header>
        <section className="mt-lg">
          <h3 className="text-md">The short version</h3>
          <p className="mt-xs text-md">
            We ended {name} with{' '}
            <span className="num">{cents(v('cash_month_end', month), { compact: true })}</span> in the bank
            and spent <span className="num">{bp(Math.abs(spend.change_bp ?? 0))}</span>{' '}
            {(spend.change_bp ?? 0) <= 0 ? 'less' : 'more'} in {monthName(spend.period)} than in{' '}
            {monthName(spend.previous_period)}. MRR is{' '}
            <span className="num">{cents(v('mrr', rev.period))}</span>
            {rev.in_flight ? ' so far' : ''} in {monthName(rev.period)}, {rev.change < 0 ? 'down' : 'up'}{' '}
            <span className="num">{cents(Math.abs(rev.change))}</span> on {monthName(rev.previous_period)}. On
            today’s pace the money {lastsWords(run, 'base')}.
          </p>
        </section>
        <section className="mt-lg">
          <h3 className="text-md">Headline numbers</h3>
          <dl className="mt-sm grid gap-0 border-t border-print-rule sm:grid-cols-2">
            {KPIS.map(([k, val, s]) => (
              <div
                key={k}
                className="flex items-baseline justify-between gap-sm border-b border-print-rule py-xs"
              >
                <dt className="text-sm">{k}</dt>
                <dd className="text-right">
                  <span className="num block text-md">{val}</span>
                  <span className="block text-xs text-print-muted">{s}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="mt-lg">
          <h3 className="text-md">What changed</h3>
          <ul className="mt-xs list-disc space-y-2xs pl-lg text-md">
            {spend.movers.slice(0, 3).map((m) => (
              <li key={m.name}>
                {m.name}: <span className="num">{cents(m.change, { sign: true })}</span>
              </li>
            ))}
            {rev.movers.map((m) => (
              <li key={m.name}>
                {m.name}: <span className="num">{cents(m.change, { sign: true })}</span> MRR
              </li>
            ))}
          </ul>
        </section>
        <section className="mt-lg">
          <h3 className="text-md">Challenge</h3>
          <p className="mt-xs text-md">
            Winning back or replacing the {monthName(rev.period)} cancellations, and deciding on the next
            hires with runway in view.
          </p>
        </section>
        <p className="mt-xl border-t border-print-rule pt-sm text-xs text-print-muted">
          Every figure comes from the saved run of {run.company.data_as_of}
          {run.meta.is_mock ? ' (sample company data)' : ''}.
        </p>
      </article>
      <div className="no-print mx-auto mt-xl grid max-w-3xl gap-md md:grid-cols-2">
        <ArrivesLater title="Plan vs actual" when="S9">
          “We said $165K; we spent $178K.” This needs a saved plan to compare against, which the engine keeps
          from S9.
        </ArrivesLater>
        <ArrivesLater title="Share link and data room" when="after V1">
          A live link for investors, always on the latest run, and a data room for fundraising.
        </ArrivesLater>
      </div>
    </div>
  );
}
