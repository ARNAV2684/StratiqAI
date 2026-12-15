'use client';
/**
 * Connections (S2.2.5), from Nova's page: how the data flows, then each source. V1 reads QuickBooks and
 * Stripe, read-only (the ask-only line, S2.6.14); bank feeds, Xero, payroll, Slack and "use Nova from your
 * own Claude or ChatGPT" are shown as arriving later (S2.8.4). Live connections arrive in S6 and S7.
 *
 * The redesign, step 6: the flow is a picture (`data-flow.tsx`) with its four steps folded under it, and the
 * sources are a list.
 */
import { useState } from 'react';
import { Figures, PageHeader, StatusChip, count, dayLong, usePageBriefing } from '@stratiq/ui/nova';
import { useMaybeRun } from '@/components/nova/run-context';
import { sourceMoving, sourceOn } from '@/lib/connections/source-on';
import { hasRunFacts } from '@/lib/run/company-run';
import type { QuickBooksStatusView } from '@/lib/quickbooks/status';
import type { StripeStatusView } from '@/lib/stripe-data/status';
import { DataFlow, type FlowSource } from './data-flow';
import { QuickBooksRow } from './quickbooks-row';
import { SourceRow } from './source-row';
import { StripeRow } from './stripe-row';

/** The company's live Stripe (S6.5.3). Absent in the practice tour, which keeps its practice row. */
export interface LiveStripe {
  view: StripeStatusView;
  timeZone: string;
  canManage: boolean;
  /** What came back from Stripe's page (`?stripe=<result>`), in plain words. */
  message?: string | null;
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
  ['B', 'Bank feeds', 'Your bank balance and transactions, straight from the bank.'],
  ['X', 'Xero', 'For companies that keep their books in Xero.'],
  ['P', 'Payroll (Gusto, Rippling)', 'Headcount and payroll by person.'],
  ['S', 'Slack', 'The morning message in Slack as well as email.'],
  [
    'AI',
    'Use Nova from your own Claude or ChatGPT',
    'Ask your numbers from the AI assistant you already use.',
  ],
] as const;

export function Connections({
  stripe,
  quickbooks,
}: { stripe?: LiveStripe; quickbooks?: LiveQuickBooks } = {}) {
  // Connections opens before the company's first run too (S9 chunk A): it's where the books get connected.
  const run = useMaybeRun();
  usePageBriefing('connections', [
    {
      anchor: 'flow',
      text: 'I never make numbers up. Your tools feed a math engine that calculates every figure the same way an accountant would. I sit on top: I explain, remember and advise.',
    },
  ]);
  // The picture follows the list: a disconnect or a refresh there shows here too.
  const [qbState, setQbState] = useState(quickbooks?.view.state);
  const [stState, setStState] = useState(stripe?.view.state);
  const flowOf = (state: typeof qbState): FlowSource =>
    state === undefined
      ? { on: true }
      : {
          on: sourceOn(state),
          moving: sourceMoving(state),
          status: state === 'disconnected' ? 'Disconnected' : 'Not connected',
        };
  const lastRead = (
    <>
      Last read: <span className="num">{run ? dayLong(run.company.data_as_of) : '—'}</span>
    </>
  );
  return (
    <div className="stack">
      <PageHeader
        title="Where your numbers come from"
        sub="Nova reads your numbers. It never changes your books."
      />

      <DataFlow run={run} quickbooks={flowOf(qbState)} stripe={flowOf(stState)}>
        <details className="gloss">
          <summary>How your data flows, step by step</summary>
          <ol className="flow-steps">
            {FLOW.map((f) => (
              <li key={f.title}>
                <small>{f.layer}</small>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </li>
            ))}
          </ol>
        </details>
      </DataFlow>

      <div className="sec">
        <h2 id="connected">Connected</h2>
        <p className="sub">Both are read-only.</p>
      </div>
      <section className="panel card" aria-labelledby="connected">
        <ul className="lines src">
          {quickbooks ? (
            <QuickBooksRow
              initial={quickbooks.view}
              timeZone={quickbooks.timeZone}
              canManage={quickbooks.canManage}
              message={quickbooks.message}
              demo={quickbooks.demo}
              onState={setQbState}
            />
          ) : (
            <SourceRow
              mark="QB"
              name="QuickBooks"
              reads="Ledger, accounts, vendors, the P&L and balance sheet"
              chip={<StatusChip tone="gain">Read-only</StatusChip>}
              when={lastRead}
              on
            />
          )}
          {stripe ? (
            <StripeRow
              initial={stripe.view}
              timeZone={stripe.timeZone}
              canManage={stripe.canManage}
              message={stripe.message}
              demo={stripe.demo}
              onState={setStState}
            />
          ) : (
            <SourceRow
              mark="St"
              name="Stripe"
              reads="Customers, subscriptions, invoices and payouts"
              chip={<StatusChip tone="gain">Read-only</StatusChip>}
              when={lastRead}
              on
            />
          )}
        </ul>
        <p className="sub mt-sm">
          <Figures
            text={
              quickbooks
                ? 'Nova reads both read-only. It never changes anything in QuickBooks or Stripe.'
                : stripe && run?.meta.is_mock
                  ? 'QuickBooks: the sample company’s books stand in for yours until QuickBooks is connected.'
                  : run?.meta.is_mock
                    ? `Sample company data: the sample company’s books stand in for yours until QuickBooks and Stripe are connected. ${count(run.facts.trust.rows_matched)} rows matched.`
                    : run && hasRunFacts(run)
                      ? `${count(run.facts.trust.rows_matched)} rows matched.`
                      : 'Nova reads both read-only. It never changes anything in QuickBooks or Stripe.'
            }
          />
        </p>
      </section>

      <div className="sec">
        <h2 id="later">Coming later</h2>
        <p className="sub">After V1.</p>
      </div>
      <section className="panel thin card" aria-labelledby="later">
        <ul className="lines later">
          {LATER.map(([mark, name, text]) => (
            <li key={name}>
              <span className="logo" aria-hidden="true">
                {mark}
              </span>
              <div className="name">
                <h3>{name}</h3>
                <small>{text}</small>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
