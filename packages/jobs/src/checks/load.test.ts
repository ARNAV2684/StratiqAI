import { describe, expect, it, vi } from 'vitest';
import type { ResultRow } from '@stratiq/engine';
import type { SavedResult } from '@stratiq/db/engine-runs';
import { runChecks } from './index';
import {
  ALL_RULES,
  FAILED_RUN_RULES,
  SYNC_RULES,
  loadAfterFailedRun,
  loadAfterGoodRun,
  loadAfterSync,
  loadDetails,
  latestCompleteMonth,
  type RunRecord,
} from './load';
import { COMPANY, NOW, RUN, facts, memorySource, practiceSource } from './memory.testing';

describe('loadDetails on the practice company (planted cases, docs/data/practice-company.md)', () => {
  it('finds the names and dates behind the flagged rows, from the books', async () => {
    const { source, results } = practiceSource();
    const details = await loadDetails(source, COMPANY, RUN, results as SavedResult[]);
    // Planted case 1: two $6,000 checks to Brightline Media, 7 and 16 May 2026. The transaction IDs are
    // the fixture's own (fixtures/practice-company/canonical/qb_ledger_lines.json: qb:txn:1304, qb:txn:1310).
    expect(details.duplicates).toEqual({
      '1310': {
        party: 'Brightline Media',
        direction: 'out',
        earlierTxnId: '1304',
        earlierDate: '2026-05-07',
        laterDate: '2026-05-16',
      },
    });
    // Planted cases 3 and 4: a € bill in the books and a € invoice in Stripe.
    expect(details.nonUsdCurrencies).toEqual(['EUR']);
    // Planted case 6: the books open on 1 Nov 2024.
    expect(details.firstSetupEntryDate).toBe('2024-11-01');
    // Nothing else is planted: no double refund, no data check gap (answer key: all three counts are 0).
    expect(details.doubleRefunds).toEqual({});
    expect(details.dataCheckPlaces).toEqual([]);
  });

  it('gives the checks the Brightline message of demo 1', async () => {
    const { source } = practiceSource();
    const loaded = await loadAfterGoodRun({ facts: facts(), engine: source }, COMPANY, RUN, NOW);
    const item = runChecks(loaded!.input).find((f) => f.rule === 'possible_duplicate');
    expect(item?.message).toBe(
      'Two payments to Brightline Media of $6,000.00, 9 days apart (May 7, 2026 and May 16, 2026). If one is a mistake, your spending is $6,000.00 too high.',
    );
    expect(item?.key).toBe('possible_duplicate:1304|1310');
  });
});

describe('loadDetails on hand-made rows (each figure is stated here)', () => {
  const row = (metric: string, period: string, value: number, sources: string[] = []): ResultRow => ({
    metric,
    period,
    scenario: '',
    value,
    unit: 'cents',
    label: '',
    sources,
  });
  const results = [
    row('income', '2026-09', 2_000_000),
    row('cash_month_end', '2026-09', 50_000_000),
    row('rollforward_breaks', 'as-of', 2, ['qb:line:7:1', 'qb:line:9:1']),
    row('pnl_tieout_mismatches', 'as-of', 2, ['qb:report:pl:income:2026-09', 'qb:report:pl:net:2026-09']),
    row('cash_tieout_mismatches', 'as-of', 1, ['qb:report:bs:bank:2026-09']),
    row('possible_double_refund:re_1', 'as-of', 50_000, ['stripe:refund:re_1', 'qb:line:20:1']),
  ];
  const tables = {
    qb_ledger_lines: [
      {
        id: 'qb:line:7:1',
        txn_id: 'qb:txn:7',
        account_id: 'qb:account:35',
        txn_date: '2026-08-14',
        amount_cents: -100,
      },
      {
        id: 'qb:line:9:1',
        txn_id: 'qb:txn:9',
        account_id: 'qb:account:35',
        txn_date: '2026-08-02',
        amount_cents: -100,
      },
      {
        id: 'qb:line:20:1',
        txn_id: 'qb:txn:20',
        account_id: 'qb:account:35',
        txn_date: '2026-04-25',
        amount_cents: -50_000,
      },
    ],
    qb_accounts: [{ id: 'qb:account:35', name: 'Checking' }],
    qb_report_totals: [
      {
        id: 'qb:report:pl:income:2026-09',
        month: '2026-09',
        row_key: 'total_income',
        amount_cents: 2_100_000,
      },
      { id: 'qb:report:pl:net:2026-09', month: '2026-09', row_key: 'net_income', amount_cents: 1 },
      {
        id: 'qb:report:bs:bank:2026-09',
        month: '2026-09',
        row_key: 'total_bank_accounts',
        amount_cents: 49_000_000,
      },
    ],
    stripe_refunds: [{ id: 'stripe:refund:re_1', refund_date: '2026-04-22' }],
  };

  it('takes our figure from the saved rows and QuickBooks’ from its report row', async () => {
    const { source } = memorySource(results, tables);
    const details = await loadDetails(source, COMPANY, RUN, results as SavedResult[]);
    expect(details.dataCheckPlaces).toEqual([
      // One place per account, from its first break (2 Aug, before 14 Aug).
      { check: 'rollforward', accountId: 'qb:account:35', account: 'Checking', fromDate: '2026-08-02' },
      // Net income has no line of its own, so only Income is a place.
      { check: 'pnl', month: '2026-09', line: 'Income', oursCents: 2_000_000, theirsCents: 2_100_000 },
      { check: 'cash', month: '2026-09', oursCents: 50_000_000, theirsCents: 49_000_000 },
    ]);
    expect(details.doubleRefunds).toEqual({
      re_1: { refundDate: '2026-04-22', paymentDate: '2026-04-25', bankAccount: 'Checking' },
    });
  });
});

describe('the three ways in (S13.1.4)', () => {
  it('after a good run: every rule, on that run’s own ID, never "the latest run"', async () => {
    const { source, latestRun } = practiceSource();
    const loaded = await loadAfterGoodRun({ facts: facts(), engine: source }, COMPANY, RUN, NOW);
    expect(loaded!.ran).toBe(ALL_RULES);
    expect(loaded!.input.lastGoodRun).toEqual({
      id: RUN,
      createdAt: '2026-11-20T05:00:00Z',
      asOf: '2026-11-19',
    });
    expect(loaded!.input.newestRun?.id).toBe(RUN);
    expect(latestRun).not.toHaveBeenCalled();
  });

  it('after a good run: reads nothing for a run that is unknown or failed', async () => {
    const { source } = practiceSource();
    const failed = facts({
      run: async () => ({ id: 'x', companyId: COMPANY, createdAt: NOW, status: 'failed', asOf: null }),
    });
    expect(await loadAfterGoodRun({ facts: facts(), engine: source }, COMPANY, 'unknown', NOW)).toBeNull();
    expect(await loadAfterGoodRun({ facts: failed, engine: source }, COMPANY, 'x', NOW)).toBeNull();
  });

  it('after a failed run: engine_run_failed only, against the last good run', async () => {
    const { source } = practiceSource();
    const bad: RunRecord = {
      id: 'run-bad',
      companyId: COMPANY,
      createdAt: '2026-11-21T05:00:00Z',
      status: 'failed',
      asOf: null,
    };
    const loaded = await loadAfterFailedRun(
      { facts: facts({ run: async (id) => (id === 'run-bad' ? bad : null) }), engine: source },
      COMPANY,
      'run-bad',
      NOW,
    );
    expect(loaded.ran).toBe(FAILED_RUN_RULES);
    const findings = runChecks(loaded.input);
    expect(findings.map((f) => f.rule)).toEqual(['engine_run_failed']);
    expect(findings[0]!.message).toBe(
      "We couldn't work out today's numbers. You're seeing the numbers from November 20, 2026.",
    );
  });

  it('after a run that could not be saved: reads the newest run instead', async () => {
    const { source } = practiceSource();
    const newest = vi.fn(async () => ({
      id: 'run-bad',
      companyId: COMPANY,
      createdAt: '2026-11-21T05:00:00Z',
      status: 'failed' as const,
    }));
    const loaded = await loadAfterFailedRun(
      { facts: facts({ newestRun: newest }), engine: source },
      COMPANY,
      null,
      NOW,
    );
    expect(newest).toHaveBeenCalledWith(COMPANY);
    expect(runChecks(loaded.input).map((f) => f.rule)).toEqual(['engine_run_failed']);
  });

  it('after a sync: the two connection rules only', async () => {
    const { source } = practiceSource();
    const broken = facts({
      connections: async () => [
        {
          source: 'quickbooks',
          status: 'error',
          connectedAt: '2026-01-01T00:00:00Z',
          lastGoodSyncAt: '2026-11-18T04:00:00Z',
          lastSyncFailed: true,
        },
      ],
    });
    const loaded = await loadAfterSync({ facts: broken, engine: source }, COMPANY, NOW);
    expect(loaded.ran).toBe(SYNC_RULES);
    expect(runChecks(loaded.input).map((f) => f.key)).toEqual(['connection_broken:quickbooks']);
  });
});

describe('latestCompleteMonth', () => {
  it('is the newest month with Income (the practice run: October 2026, answer key)', () => {
    expect(latestCompleteMonth(practiceSource().results as SavedResult[])).toBe('2026-10');
  });
});
