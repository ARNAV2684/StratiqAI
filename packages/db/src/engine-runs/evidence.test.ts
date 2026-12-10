// S8.8.2 · Evidence counts: how many cleaned rows sit behind a number, and behind a whole run (the Home
// trust line), on a pretend database (Arnav, 30 Nov 2026: "Answer key + made-up cases": the counts
// behind each number are checked on a pretend database).
import { AS_OF, resultParents, type ResultKey } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import { evidenceCounts, runEvidence, type EngineReadSource } from './read';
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

/** The source, with every read it is asked for counted. */
function counted(source: EngineReadSource) {
  let reads = 0;
  const wrapped = new Proxy(source, {
    get(target, prop) {
      const value = Reflect.get(target, prop) as unknown;
      if (typeof value !== 'function') return value;
      return (...args: unknown[]) => {
        reads += 1;
        return (value as (...a: unknown[]) => unknown).apply(target, args);
      };
    },
  });
  return { source: wrapped, reads: () => reads };
}

/** The same source without the one-read list of sources: the walk reads one number at a time. */
const oneAtATime = (source: EngineReadSource): EngineReadSource => {
  const { sourcesOfMetrics: _skip, ...rest } = source;
  return rest;
};

/**
 * A made-up run whose projected runway sits on a long chain, like a real one: eight complete months, and
 * every number the engine's own lineage says runway is worked out from, each with a row of its own.
 */
function runwayRun() {
  const complete = Array.from({ length: 8 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
  const months = { complete, current: null };
  const rows: TestRow[] = complete.flatMap((p) => [
    { metric: 'income', period: p, value: 1 },
    { metric: 'mrr', period: p, value: 1 },
  ]);
  const runway: ResultKey = { metric: 'projected_runway_months_from_now', period: AS_OF, scenario: 'base' };
  const seen = new Map<string, ResultKey>();
  const todo = [runway];
  for (let k = todo.pop(); k; k = todo.pop()) {
    const name = `${k.metric}|${k.period}|${k.scenario}`;
    if (seen.has(name)) continue;
    seen.set(name, k);
    todo.push(...resultParents(k, months));
  }
  let line = 0;
  for (const k of seen.values()) {
    const existing = rows.find(
      (r) => r.metric === k.metric && r.period === k.period && (r.scenario ?? '') === k.scenario,
    );
    const sources = [`qb:line:${(line += 1)}`, 'qb:line:shared'];
    if (existing) existing.sources = sources;
    else rows.push({ ...k, value: 1, sources });
  }
  return { rows, runway, numbers: seen.size };
}

describe('the rows behind a long chain, in a few reads (fix, 10 Dec 2026)', () => {
  // A runway answer on Sandbox Co read 366 numbers one after another: about 2 minutes from this laptop.
  it('reads a runway chain in a handful of reads, with the same counts as one number at a time', async () => {
    const { rows, runway, numbers } = runwayRun();
    expect(numbers).toBeGreaterThan(50);
    const batched = counted(testSource(rows).source);
    const slow = counted(oneAtATime(testSource(rows).source));
    const fast = await evidenceCounts(batched.source, RUN, runway);
    expect(fast).toEqual(await evidenceCounts(slow.source, RUN, runway));
    expect(fast.quickbooksRows).toBe(numbers + 1);
    expect(batched.reads()).toBeLessThanOrEqual(5);
    expect(slow.reads()).toBeGreaterThan(numbers);
  });

  it('still leaves out the parents of a number the run does not have', async () => {
    // Income and COGS for 2026-10 have rows, but this run has no net income to lead to them.
    const { source } = testSource(ROWS.filter((r) => r.metric !== 'net_income'));
    expect(
      await evidenceCounts(source, RUN, { metric: 'net_income', period: '2026-10', scenario: '' }),
    ).toEqual({ quickbooksRows: 0, stripeRows: 0, stripeInvoices: 0 });
  });

  it('counts the same with and without the one-read list, for every number of the made-up run', async () => {
    for (const r of ROWS) {
      const key = { metric: r.metric, period: r.period, scenario: r.scenario ?? '' };
      expect(await evidenceCounts(pretend().source, RUN, key)).toEqual(
        await evidenceCounts(oneAtATime(pretend().source), RUN, key),
      );
    }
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
