'use client';
/**
 * Connections (S2.2.5), from Nova's page: how the data flows, then each source. V1 reads QuickBooks and
 * Stripe, read-only (the ask-only line, S2.6.14); bank feeds, Xero, payroll, Slack and "use Nova from your
 * own Claude or ChatGPT" are shown as arriving later (S2.8.4). Live connections arrive in S6 and S7.
 */
import {
  ArrivesLater,
  Figures,
  PageHeader,
  StatusChip,
  count,
  dayLong,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { ShieldCheck } from '@stratiq/ui/nova/kit';
import { useMaybeRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';
import type { QuickBooksStatusView } from '@/lib/quickbooks/status';
import type { StripeStatusView } from '@/lib/stripe-data/status';
import { QuickBooksRow } from './quickbooks-row';
import { StripeRow } from './stripe-row';

/** The company's live Stripe (S6.5.3). Absent in the practice tour, which keeps its practice row. */
export interface LiveStripe {
  view: StripeStatusView;
  timeZone: string;
  canManage: boolean;
  demo?: boolean;
}

/** The company's live QuickBooks (S7.6.1). Absent in the practice tour, which keeps its practice row. */
export interface LiveQuickBooks {
  view: QuickBooksStatusView;
  timeZone: string;
  canManage: boolean;
  /** What came back from Intuit's page (`?quickbooks=<result>`), in plain words. */
  message?: string | null;
  demo?: boolean;
}

const FLOW = [
  {
    layer: 'Your sources',
    title: 'QuickBooks and Stripe',
    text: 'Connected once, read-only. Nova never writes to them.',
  },
  {
    layer: 'The books, cleaned',
    title: 'One set of rows',
    text: 'Every record in one shape, checked against the source.',
  },
  {
    layer: 'The engine',
    title: 'One set of numbers',
    text: 'Plain rules, saved with every run, never overwritten.',
  },
  { layer: 'Nova', title: 'Plain English', text: 'Explains the numbers and remembers why you decided.' },
];

const LATER = [
  ['Bank feeds', 'Your bank balance and transactions, straight from the bank.'],
  ['Xero', 'For companies that keep their books in Xero.'],
  ['Payroll (Gusto, Rippling)', 'Headcount and payroll by person.'],
  ['Slack', 'The morning message in Slack as well as email.'],
  ['Use Nova from your own Claude or ChatGPT', 'Ask your numbers from the AI assistant you already use.'],
] as const;

export function Connections({
  stripe,
  quickbooks,
}: { stripe?: LiveStripe; quickbooks?: LiveQuickBooks } = {}) {
  // Connections opens before the company's first run too (S9 chunk A): it's where the books get connected.
  const run = useMaybeRun();
  const live = Boolean(stripe || quickbooks);
  usePageBriefing('connections', [
    {
      anchor: 'flow',
      text: 'I never make numbers up. Your tools feed a math engine that calculates every figure the same way an accountant would. I sit on top: I explain, remember and advise.',
    },
  ]);
  return (
    <div>
      <PageHeader
        title="Where your numbers come from"
        sub="StratiqAI reads your QuickBooks and Stripe. It never changes anything in them."
      />
      <p className="mb-xl flex items-center gap-xs text-md text-ink">
        <ShieldCheck size={18} aria-hidden="true" className="text-ok" />
        Nova reads your numbers. It never changes your books.
      </p>

      <section data-nova="flow">
        <h2 className="mb-md text-2xl">How your data flows</h2>
        <ol className="panels md:grid-cols-4">
          {FLOW.map((f) => (
            <li key={f.title} className="p-lg">
              <div className="text-xs text-muted">{f.layer}</div>
              <h3 className="mt-2xs text-md">{f.title}</h3>
              <p className="mt-2xs text-sm text-ink-2">{f.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-2xl">
        <h2 className="mb-md text-2xl">Connected</h2>
        <div className="panel overflow-x-auto p-lg" tabIndex={0} role="region" aria-label="Connected">
          <table className={live ? 'table min-w-[720px]' : 'table min-w-[560px]'}>
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">{live ? 'Status' : 'Access'}</th>
                <th scope="col">Nova reads</th>
                <th scope="col">{live ? 'Last synced' : 'Last read'}</th>
                {live && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {quickbooks ? (
                <QuickBooksRow
                  initial={quickbooks.view}
                  timeZone={quickbooks.timeZone}
                  canManage={quickbooks.canManage}
                  message={quickbooks.message}
                  demo={quickbooks.demo}
                />
              ) : (
                <tr>
                  <th scope="row" className="font-medium">
                    QuickBooks
                  </th>
                  <td>
                    <StatusChip tone="gain">Read-only</StatusChip>
                  </td>
                  <td className="text-ink-2">Ledger, accounts, vendors, the P&amp;L and balance sheet</td>
                  <td className="num">{run ? dayLong(run.company.data_as_of) : '—'}</td>
                  {live && <td />}
                </tr>
              )}
              {stripe ? (
                <StripeRow
                  initial={stripe.view}
                  timeZone={stripe.timeZone}
                  canManage={stripe.canManage}
                  demo={stripe.demo}
                />
              ) : (
                <tr>
                  <th scope="row" className="font-medium">
                    Stripe
                  </th>
                  <td>
                    <StatusChip tone="gain">Read-only</StatusChip>
                  </td>
                  <td className="text-ink-2">Customers, subscriptions, invoices and payouts</td>
                  <td className="num">{run ? dayLong(run.company.data_as_of) : '—'}</td>
                  {live && <td />}
                </tr>
              )}
            </tbody>
          </table>
          <p className="mt-sm text-xs text-muted">
            <Figures
              text={
                quickbooks
                  ? 'Nova reads both read-only. It never changes anything in QuickBooks or Stripe.'
                  : stripe && run?.meta.is_mock
                    ? 'QuickBooks: the practice company’s books stand in for yours until QuickBooks is connected.'
                    : run?.meta.is_mock
                      ? `Practice numbers: the practice company’s books stand in for yours until QuickBooks (S7) and Stripe (S6) are connected. ${count(run.facts.trust.rows_matched)} rows matched.`
                      : run && hasRunFacts(run)
                        ? `${count(run.facts.trust.rows_matched)} rows matched.`
                        : 'Nova reads both read-only. It never changes anything in QuickBooks or Stripe.'
              }
            />
          </p>
        </div>
      </section>

      <section className="mt-2xl">
        <h2 className="mb-md text-2xl">Coming later</h2>
        <div className="grid gap-md md:grid-cols-2">
          {LATER.map(([t, d]) => (
            <ArrivesLater key={t} title={t} when="after V1">
              {d}
            </ArrivesLater>
          ))}
        </div>
      </section>
    </div>
  );
}
