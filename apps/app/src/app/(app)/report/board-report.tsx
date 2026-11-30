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
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';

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
        <NotReadyYet title="Your first update" as="h2">
          The update explains what moved and why, so it arrives once your numbers carry those explanations.
        </NotReadyYet>
      </div>
    );
  return <DraftedReport />;
}

function DraftedReport() {
  const run = useRun();
  const { toast } = useNova();
  const doc = useRef<HTMLElement>(null);
  const v = (m: string, p: string, s: '' | 'base' | 'worst' = '') => findResult(run, m, p, s)?.value ?? null;
  const spend = run.facts.insights.find((i) => i.area === 'spending')!;
  const rev = run.facts.insights.find((i) => i.area === 'revenue')!;

  const KPIS: [string, string, ReactNode][] = [
    [
      'MRR',
      cents(v('mrr', '2026-11')),
      <>
        <span className="num">{cents(rev.change, { sign: true })}</span> so far in November
      </>,
    ],
    ['ARR', cents(v('arr', '2026-11'), { compact: true }), 'MRR × 12'],
    [
      'Paying customers',
      count(v('active_customers', '2026-11')),
      <>
        <span className="num">{count(v('active_customers', '2026-10'))}</span> at the end of October
      </>,
    ],
    ['Cash in the bank', cents(v('cash_month_end', '2026-10'), { compact: true }), '31 October 2026'],
    ['Net Cash Burn', cents(v('net_cash_burn', '2026-10'), { compact: true }), 'October'],
    [
      'Runway',
      monthCount(v('projected_runway_months_from_now', AS_OF, 'base')),
      `money runs out ${monthLong(v('projected_runway_month', AS_OF, 'base'))}`,
    ],
  ];

  usePageBriefing('report', [
    { anchor: 'report-doc', text: 'Your October investor update is drafted and ready to review.' },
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
          title="October investor update"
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
          <h2 className="mt-2xs max-w-none text-2xl">October 2026</h2>
        </header>
        <section className="mt-lg">
          <h3 className="text-md">The short version</h3>
          <p className="mt-xs text-md">
            We ended October with{' '}
            <span className="num">{cents(v('cash_month_end', '2026-10'), { compact: true })}</span> in the
            bank and spent <span className="num">{bp(Math.abs(spend.change_bp ?? 0))}</span> less than in
            September. Two customers cancelled in November, so MRR is{' '}
            <span className="num">{cents(v('mrr', '2026-11'))}</span>. On today’s pace the money lasts until{' '}
            {monthLong(v('projected_runway_month', AS_OF, 'base'))}.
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
                {m.name} cancelled (<span className="num">{cents(Math.abs(m.change))}</span> MRR)
              </li>
            ))}
          </ul>
        </section>
        <section className="mt-lg">
          <h3 className="text-md">Challenge</h3>
          <p className="mt-xs text-md">
            Winning back or replacing the two November cancellations, and deciding on the next hires with
            runway in view.
          </p>
        </section>
        <p className="mt-xl border-t border-print-rule pt-sm text-xs text-print-muted">
          Every figure comes from the saved run of {run.company.data_as_of}
          {run.meta.is_mock ? ' (practice numbers)' : ''}.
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
