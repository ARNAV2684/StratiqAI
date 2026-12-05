// S8.7.1, S8.7.2 · The engine's read functions on a pretend database that holds one saved practice run
// (Arnav, 30 Nov 2026: "Answer key, Northstar, database": the read functions on a pretend database).
// Every expected figure is a literal from the answer key (docs/data/answer-key.csv), never recomputed.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL_FILES, computeCore, coreResultRows, type EngineInputs } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import {
  drillDown,
  evidenceCounts,
  keyedResults,
  latestRun,
  resultFor,
  runEvidence,
  scenarioValues,
  series,
  type EngineReadSource,
  type EngineRunInfo,
} from './read';

const DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'fixtures',
  'practice-company',
  'canonical',
);
const file = (name: string): unknown =>
  JSON.parse(readFileSync(join(DIR, `${name}.json`), 'utf8')) as unknown;
const inputs = { company: file('company') } as Record<string, unknown>;
for (const [key, name] of Object.entries(CANONICAL_FILES)) inputs[key] = file(name);
const practice = inputs as unknown as EngineInputs;
const rows = coreResultRows(computeCore(practice, { asOf: practice.company.data_as_of }));

const COMPANY = 'c0000000-0000-4000-8000-00000000000a';
const RUN: EngineRunInfo = {
  id: 'run-2',
  companyId: COMPANY,
  createdAt: '2026-11-20T02:05:00Z',
  trigger: 'nightly',
  status: 'succeeded',
  asOf: '2026-11-19',
  dataVersion: 'quickbooks:1,stripe:2',
  rulesVersion: '2026.11.29-1',
  assumptionsVersion: 'L13-L14',
  inputHash: 'a'.repeat(64),
  resultCount: rows.length,
};

/** The pretend database: one company's one run, its results, their sources and the cleaned rows. */
function pretend() {
  const companiesAsked = new Set<string>();
  const cleaned: Record<string, Record<string, unknown>[]> = {};
  for (const name of Object.values(CANONICAL_FILES)) cleaned[name] = file(name) as Record<string, unknown>[];
  const source: EngineReadSource = {
    async latestRun(companyId) {
      companiesAsked.add(companyId);
      return companyId === COMPANY ? RUN : null;
    },
    async results(companyId, runId, filter) {
      companiesAsked.add(companyId);
      if (companyId !== COMPANY || runId !== RUN.id) return [];
      return rows
        .filter((r) => filter.metric === undefined || r.metric === filter.metric)
        .filter((r) => filter.metricPrefix === undefined || r.metric.startsWith(filter.metricPrefix))
        .filter((r) => filter.period === undefined || r.period === filter.period)
        .filter((r) => filter.scenario === undefined || r.scenario === filter.scenario)
        .map(({ metric, period, scenario, value, unit, label }) => ({
          metric,
          period,
          scenario,
          value,
          unit,
          label,
        }));
    },
    async sourcePage(companyId, runId, key, offset, limit) {
      companiesAsked.add(companyId);
      const r = rows.find(
        (x) => x.metric === key.metric && x.period === key.period && x.scenario === key.scenario,
      );
      if (companyId !== COMPANY || runId !== RUN.id || !r || r.sources.length === 0) return null;
      return { total: r.sources.length, ids: r.sources.slice(offset, offset + limit) };
    },
    async sourceRows(companyId, table, column, ids) {
      companiesAsked.add(companyId);
      return (cleaned[table] ?? []).filter((row) => ids.includes(row[column] as string));
    },
    async runSourceIds(companyId, runId) {
      companiesAsked.add(companyId);
      return companyId === COMPANY && runId === RUN.id ? rows.flatMap((r) => r.sources) : [];
    },
  };
  return { source, companiesAsked };
}

describe('the latest run and its numbers (S8.7.1)', () => {
  it("finds the company's latest run, and nothing for a company with none", async () => {
    const { source } = pretend();
    expect(await latestRun(source, COMPANY)).toEqual(RUN);
    expect(await latestRun(source, 'c0000000-0000-4000-8000-00000000000b')).toBeNull();
  });

  it('reads one number by metric and period', async () => {
    const { source } = pretend();
    expect(await resultFor(source, RUN, 'available_cash', 'as-of')).toMatchObject({
      value: 73_646_149,
      unit: 'cents',
    });
    expect(await resultFor(source, RUN, 'net_income', '2026-10')).toMatchObject({ value: -6_962_374 });
    expect(await resultFor(source, RUN, 'net_income', '2031-01')).toBeNull();
  });

  it('reads a series month by month, oldest first, as-of figures left out', async () => {
    const { source } = pretend();
    const mrr = await series(source, RUN, 'mrr');
    expect(mrr).toHaveLength(25);
    expect(mrr[0]).toMatchObject({ period: '2024-11', value: 90_000 });
    expect(mrr.at(-1)).toMatchObject({ period: '2026-11', value: 1_720_000 });
  });

  it('reads Base, Best and Worst side by side', async () => {
    const { source } = pretend();
    // answer key: Base and Best never run out (ADR-0101), so their run-out month is unavailable.
    const runway = await scenarioValues(source, RUN, 'projected_runway_month', 'as-of');
    expect(runway.base).toMatchObject({ value: null, unit: 'unavailable' });
    expect(runway.best).toMatchObject({ value: null, unit: 'unavailable' });
    expect(runway.worst).toMatchObject({ value: 202_705 });
    const positive = await scenarioValues(source, RUN, 'cash_flow_positive_month', 'as-of');
    expect(positive.base).toMatchObject({ value: 202_710, unit: 'yyyymm' });
    expect(positive.best).toMatchObject({ value: 202_704 });
  });

  it('reads keyed numbers with the names a screen shows', async () => {
    const { source } = pretend();
    const vendors = await keyedResults(source, RUN, 'expense_by_vendor', '2026-10');
    expect(vendors.find((v) => v.key === 'qb:vendor:202')).toMatchObject({
      label: 'Harlan Street Properties',
      value: 450_000,
    });
    expect(vendors.find((v) => v.key === 'none')).toMatchObject({ label: 'no vendor', value: 6_679_599 });
  });
});

describe('the practice run evidence (S8.8.2)', () => {
  it("counts the rows behind the practice run for Home's trust line", async () => {
    const { source } = pretend();
    // Counted from the practice company's cleaned files, not from the run: the run reads 542 of its
    // ledger lines and names one look-alike transaction whole; on the Stripe side, 206 invoice lines,
    // one invoice named on its own and 10 subscriptions.
    const lines = file('stripe_invoice_lines') as { id: string; invoice_id: string }[];
    const ids = new Set(rows.flatMap((r) => r.sources));
    const invoices = new Set([
      ...lines.filter((l) => ids.has(l.id)).map((l) => l.invoice_id),
      ...[...ids].filter((id) => id.startsWith('stripe:invoice:')),
    ]);
    expect(await runEvidence(source, RUN)).toEqual({
      quickbooksRows: 543,
      stripeRows: 217,
      stripeInvoices: invoices.size,
    });
  });

  it('counts the ledger lines behind October net income through its five P&L totals', async () => {
    const { source } = pretend();
    const accounts = new Map(
      (file('qb_accounts') as { id: string; classification: string; account_type: string }[]).map((a) => [
        a.id,
        a,
      ]),
    );
    const pnlTypes = ['Income', 'Cost of Goods Sold', 'Expense', 'Other Income', 'Other Expense'];
    const october = (file('qb_ledger_lines') as { account_id: string; txn_date: string }[]).filter(
      (l) => l.txn_date.startsWith('2026-10') && pnlTypes.includes(accounts.get(l.account_id)!.account_type),
    );
    expect(
      await evidenceCounts(source, RUN, { metric: 'net_income', period: '2026-10', scenario: '' }),
    ).toEqual({ quickbooksRows: october.length, stripeRows: 0, stripeInvoices: 0 });
  });
});

describe('opening a number to see what is behind it (S8.7.2)', () => {
  it('pages through the ledger lines behind a number, one page at a time (Arnav: "One page at a time")', async () => {
    const { source } = pretend();
    const key = { metric: 'gross_burn', period: '2026-10', scenario: '' };
    const first = await drillDown(source, RUN, key, { page: 0, pageSize: 2 });
    expect(first.result).toMatchObject({ value: 9_147_209 });
    expect(first.parents).toEqual([]);
    expect(first.sources.total).toBeGreaterThan(2);
    expect(first.sources.rows).toHaveLength(2);
    for (const r of first.sources.rows) {
      expect(r.table).toBe('qb_ledger_lines');
      expect(r.rows).toEqual([expect.objectContaining({ id: r.id })]);
    }
    const second = await drillDown(source, RUN, key, { page: 1, pageSize: 2 });
    expect(second.sources.rows).toHaveLength(2);
    expect(second.sources.rows.map((r) => r.id)).not.toEqual(first.sources.rows.map((r) => r.id));
  });

  it("opens cash onto each bank account's last ledger line", async () => {
    const { source } = pretend();
    const cash = await drillDown(source, RUN, { metric: 'available_cash', period: 'as-of', scenario: '' });
    expect(cash.result).toMatchObject({ value: 73_646_149 });
    const balances = cash.sources.rows.map((r) => r.rows[0]!.balance_cents as number);
    expect(balances.reduce((a, b) => a + b, 0)).toBe(73_646_149);
  });

  it('opens a number worked out from others onto those numbers, with their values', async () => {
    const { source } = pretend();
    const net = await drillDown(source, RUN, { metric: 'net_income', period: '2026-10', scenario: '' });
    expect(net.sources.total).toBe(0);
    expect(net.parents.map((p) => p.metric)).toEqual([
      'income',
      'cogs',
      'expenses',
      'other_income',
      'other_expenses',
    ]);
    expect(net.parents[0]).toMatchObject({ value: 1_960_000 });
  });

  it('opens a look-alike onto the ledger lines of the two transactions it pairs', async () => {
    const { source } = pretend();
    const pair = await drillDown(source, RUN, {
      metric: 'possible_duplicate:1310',
      period: 'as-of',
      scenario: '',
    });
    expect(pair.result).toMatchObject({ value: 600_000 });
    expect(pair.sources.rows.every((r) => r.table === 'qb_ledger_lines' && r.rows.length === 1)).toBe(true);
    // The answer key names the later transaction (1310); the earlier one is 1304, nine days before.
    expect(new Set(pair.sources.rows.map((r) => r.rows[0]!.txn_id))).toEqual(
      new Set(['qb:txn:1304', 'qb:txn:1310']),
    );
  });

  it('has nothing to open for a number another company owns', async () => {
    const { source } = pretend();
    const other = { ...RUN, companyId: 'c0000000-0000-4000-8000-00000000000b' };
    const d = await drillDown(source, other, { metric: 'available_cash', period: 'as-of', scenario: '' });
    expect(d).toMatchObject({ result: null, parents: [], sources: { total: 0, rows: [] } });
  });

  it("names the run's company on every read it makes", async () => {
    const { source, companiesAsked } = pretend();
    await drillDown(source, RUN, { metric: 'current_runway_months', period: 'as-of', scenario: '' });
    await drillDown(source, RUN, { metric: 'available_cash', period: 'as-of', scenario: '' });
    expect([...companiesAsked]).toEqual([COMPANY]);
  });
});
