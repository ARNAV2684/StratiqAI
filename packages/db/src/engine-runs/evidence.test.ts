// S8.8.2 · Evidence counts: how many cleaned rows sit behind a number, and behind a whole run (the Home
// trust line), on a pretend database (Arnav, 30 Nov 2026: "Answer key + made-up cases": the counts
// behind each number are checked on a pretend database).
import { describe, expect, it } from 'vitest';
import { evidenceCounts, runEvidence } from './read';
import { TEST_COMPANY, TEST_RUN, testSource, type TestRow } from './test-source';

const RUN = TEST_RUN;

/** A made-up run: two months, a net income made from P&L totals that share a line, and MRR's lines. */
const ROWS: TestRow[] = [
  { metric: 'income', period: '2026-09', value: 0 },
  { metric: 'income', period: '2026-10', value: 300, sources: ['qb:line:1', 'qb:line:2'] },
  { metric: 'cogs', period: '2026-10', value: 100, sources: ['qb:line:2', 'qb:line:3'] },
  { metric: 'expenses', period: '2026-10', value: 0 },
  { metric: 'other_income', period: '2026-10', value: 0 },
  { metric: 'other_expenses', period: '2026-10', value: 0 },
  { metric: 'net_income', period: '2026-10', value: 200 },
  { metric: 'mrr', period: '2026-09', value: 0 },
  {
    metric: 'mrr',
    period: '2026-10',
    value: 500,
    sources: ['stripe:il:a1', 'stripe:il:a2', 'stripe:il:b1'],
  },
  {
    metric: 'possible_double_refund_pairs',
    period: 'as-of',
    value: 1,
    sources: ['stripe:refund:r1', 'qb:txn:9'],
  },
];
/** The invoice each Stripe line is on. */
const LINES = [
  { id: 'stripe:il:a1', invoice_id: 'stripe:invoice:A' },
  { id: 'stripe:il:a2', invoice_id: 'stripe:invoice:A' },
  { id: 'stripe:il:b1', invoice_id: 'stripe:invoice:B' },
];

const pretend = () => testSource(ROWS, { stripe_invoice_lines: LINES });

describe('evidence counts behind one number (S8.8.2)', () => {
  it('counts the rows a number reads, each once', async () => {
    const { source } = pretend();
    expect(await evidenceCounts(source, RUN, { metric: 'cogs', period: '2026-10', scenario: '' })).toEqual({
      quickbooksRows: 2,
      stripeRows: 0,
      stripeInvoices: 0,
    });
  });

  it('follows a worked-out number to the rows of its parents, a shared line counted once', async () => {
    const { source } = pretend();
    // Income has lines 1 and 2, COGS lines 2 and 3: three distinct lines.
    expect(
      await evidenceCounts(source, RUN, { metric: 'net_income', period: '2026-10', scenario: '' }),
    ).toEqual({ quickbooksRows: 3, stripeRows: 0, stripeInvoices: 0 });
  });

  it('counts Stripe invoice lines as rows and by the invoices they are on', async () => {
    const { source } = pretend();
    expect(await evidenceCounts(source, RUN, { metric: 'mrr', period: '2026-10', scenario: '' })).toEqual({
      quickbooksRows: 0,
      stripeRows: 3,
      stripeInvoices: 2,
    });
  });

  it('has nothing behind a number the run does not have', async () => {
    const { source } = pretend();
    expect(await evidenceCounts(source, RUN, { metric: 'mrr', period: '2031-01', scenario: '' })).toEqual({
      quickbooksRows: 0,
      stripeRows: 0,
      stripeInvoices: 0,
    });
  });
});

describe('evidence over the whole run, for the Home trust line (S8.8.2)', () => {
  it('counts every distinct row behind any number of the run', async () => {
    const { source, companiesAsked } = pretend();
    // QuickBooks: lines 1, 2, 3 and transaction 9. Stripe: three lines and a refund, on invoices A and B.
    expect(await runEvidence(source, RUN)).toEqual({
      quickbooksRows: 4,
      stripeRows: 4,
      stripeInvoices: 2,
    });
    expect([...companiesAsked]).toEqual([TEST_COMPANY]);
  });
});
