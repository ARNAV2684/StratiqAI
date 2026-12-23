import { describe, expect, it } from 'vitest';
import {
  QB_FIRST_LOAD_JOB,
  QB_LIST_ENTITIES,
  QB_TRANSACTION_ENTITIES,
  runQuickBooksFirstLoad,
  storedWindow,
} from './first-load';
import { parseGeneralLedger, parseSummaryReport } from './reports';
import { progressSnapshot } from '../shared/progress';
import { FAKE_REALM } from '../testing/fake-quickbooks';
import { ACC } from '../testing/practice-books';
import { PRACTICE_NOW, quickBooksHarness } from '../testing/quickbooks-harness';
import { loadWindow } from './money';

/** Always 24 months and the current one (E30); the practice books begin in June 2026. */
const months = loadWindow(PRACTICE_NOW);
const idsOf = async (h: ReturnType<typeof quickBooksHarness>, objectType: string) =>
  (await h.rawStore.listLatest({ companyId: 'co_1', source: 'quickbooks', objectType }))
    .map((r) => r.sourceId)
    .sort();

describe('QuickBooks first load', () => {
  it('stores settings, lists, transaction records and the three reports for every month', async () => {
    const h = quickBooksHarness();
    const result = await runQuickBooksFirstLoad({ ...h.ctx, pageSize: 10 });

    // 24 months and the current one, whatever QuickBooks says the start date is (E30): the practice
    // company's months before June 2026 are read and are empty.
    expect(result.months).toEqual(months);
    expect(result.counts).toMatchObject({
      settings: 2,
      Account: 16,
      Customer: 1,
      Vendor: 5,
      Class: 0,
      Department: 0,
      Invoice: 6,
      Payment: 6,
      Purchase: 23,
      Transfer: 1,
      Deposit: 1,
      JournalEntry: 2,
      Bill: 0,
      'report:GeneralLedger': 25,
      'report:ProfitAndLoss': 25,
      'report:BalanceSheet': 25,
    });
    expect(result.settings.mismatches).toEqual([]);
    expect(result.settings.settings).toMatchObject({
      reportBasis: 'Accrual',
      homeCurrency: 'USD',
      companyStartDate: '2026-06-01',
    });

    for (const report of ['report:GeneralLedger', 'report:ProfitAndLoss', 'report:BalanceSheet'])
      expect(await idsOf(h, report)).toEqual(months.map((m) => `Accrual:${m}`));

    // The stored report is the exact response, and parses into the month's ledger.
    const raw = await h.rawStore.latest({
      companyId: 'co_1',
      source: 'quickbooks',
      objectType: 'report:GeneralLedger',
      sourceId: 'Accrual:2026-08',
    });
    expect(raw?.payload).toEqual(
      JSON.parse(JSON.stringify(h.books.generalLedger('2026-08-01', '2026-08-31'))),
    );
    const savings = parseGeneralLedger(raw?.payload).accounts.find((a) => a.accountId === ACC.savings);
    expect(savings?.endingBalanceCents).toBe(5_000_000);
    const pl = await h.rawStore.latest({
      companyId: 'co_1',
      source: 'quickbooks',
      objectType: 'report:ProfitAndLoss',
      sourceId: 'Accrual:2026-08',
    });
    expect(parseSummaryReport(pl?.payload).totals.Income).toBe(900_000);

    // Read-only, the right query filters, one ledger report per month.
    expect(h.server.nonGetCalls).toHaveLength(0);
    const queries = h.server.calls.map((c) => new URL(c.url).searchParams.get('query')).filter(Boolean);
    expect(queries).toContain(
      'SELECT * FROM Account WHERE Active IN (true, false) STARTPOSITION 1 MAXRESULTS 10',
    );
    expect(queries).toContain(
      "SELECT * FROM Invoice WHERE TxnDate >= '2024-11-01' STARTPOSITION 1 MAXRESULTS 10",
    );
    const ledgerCalls = h.server.calls.filter((c) => c.url.includes('/reports/GeneralLedger'));
    expect(ledgerCalls.map((c) => new URL(c.url).searchParams.get('start_date'))).toEqual(
      months.map((m) => `${m}-01`),
    );
    expect(new URL(ledgerCalls[0]?.url ?? '').searchParams.get('columns')).toBe(
      'tx_date,txn_type,doc_num,name,memo,split_acc,subt_nat_amount,rbal_nat_amount,currency',
    );
    expect(new URL(ledgerCalls[1]?.url ?? '').searchParams.get('end_date')).toBe('2024-12-31');
    expect(await storedWindow(h.cursorStore, 'co_1')).toEqual(months);
  });

  it('reads 24 months plus the current one for an older company', async () => {
    const h = quickBooksHarness({
      companyInfo: { CompanyName: 'Old Co', CompanyStartDate: '2019-01-01', FiscalYearStartMonth: 'January' },
    });
    const result = await runQuickBooksFirstLoad(h.ctx);
    expect([result.months[0], result.months.at(-1), result.months.length]).toEqual([
      '2024-11',
      '2026-11',
      25,
    ]);
  });

  it('flags a settings mismatch and still loads', async () => {
    const h = quickBooksHarness({
      preferences: {
        ReportPrefs: { ReportBasis: 'Cash' },
        CurrencyPrefs: { MultiCurrencyEnabled: false, HomeCurrency: { value: 'EUR' } },
      },
    });
    const result = await runQuickBooksFirstLoad({ ...h.ctx, expectedSettings: { basis: 'Accrual' } });
    expect(result.settings.mismatches.map((m) => m.setting)).toEqual(['home-currency', 'accounting-basis']);
    expect(result.counts['report:GeneralLedger']).toBe(25);
  });

  it('a killed load resumes where it stopped, and ends the same as an uninterrupted one', async () => {
    const h = quickBooksHarness();
    // Kill it while it reads the ledger reports.
    let ledgerReports = 0;
    h.server.intercept((call) => {
      if (call.url.includes('/reports/GeneralLedger') && ++ledgerReports >= 4)
        throw new Error('process killed');
      return null;
    });
    await expect(runQuickBooksFirstLoad({ ...h.ctx, pageSize: 10 })).rejects.toThrow('process killed');
    h.server.intercept(null);

    const saved = await h.cursorStore.get({
      companyId: 'co_1',
      source: 'quickbooks',
      job: QB_FIRST_LOAD_JOB,
      step: 'report:GeneralLedger',
    });
    expect(saved).toMatchObject({ cursor: '2025-01', done: false, count: 3 });

    const before = h.server.calls.length;
    h.clock.set(Date.UTC(2026, 11, 2)); // resumed in December: the window must not move
    const resumed = await runQuickBooksFirstLoad({ ...h.ctx, pageSize: 10, syncRunId: 'run_2' });
    const after = h.server.calls.slice(before);

    expect(resumed.months).toEqual(months);
    expect(resumed.skipped).toEqual([...QB_LIST_ENTITIES, ...QB_TRANSACTION_ENTITIES]);
    expect(after.some((c) => c.url.includes('/query'))).toBe(false);
    const resumedLedgers = after.filter((c) => c.url.includes('/reports/GeneralLedger'));
    expect(resumedLedgers.map((c) => new URL(c.url).searchParams.get('start_date'))).toEqual(
      months.slice(3).map((m) => `${m}-01`),
    );

    const clean = quickBooksHarness();
    const cleanResult = await runQuickBooksFirstLoad({ ...clean.ctx, pageSize: 10 });
    expect(resumed.counts).toEqual(cleanResult.counts);
    expect(h.rawStore.all().length).toBe(clean.rawStore.all().length);
    expect(h.rawStore.all().every((r) => r.version === 1)).toBe(true);
    for (const type of ['Account', 'Purchase', 'report:GeneralLedger', 'report:BalanceSheet'])
      expect(await idsOf(h, type)).toEqual(await idsOf(clean, type));
  });

  it('stops when its time is up and goes on from there, ending the same as one long load', async () => {
    const h = quickBooksHarness();
    const parts = [];
    for (;;) {
      let checks = 0;
      parts.push(await runQuickBooksFirstLoad({ ...h.ctx, pageSize: 10, outOfTime: () => ++checks >= 6 }));
      if (parts.at(-1)!.done) break;
      expect(parts.length).toBeLessThan(50);
    }
    expect(parts.length).toBeGreaterThan(3);
    const whole = quickBooksHarness();
    const wholeResult = await runQuickBooksFirstLoad({ ...whole.ctx, pageSize: 10 });
    expect(wholeResult.done).toBe(true);
    expect(parts.at(-1)!.counts).toEqual(wholeResult.counts);
    expect(h.rawStore.all().map((r) => [r.objectType, r.sourceId, r.version, r.hash])).toEqual(
      whole.rawStore.all().map((r) => [r.objectType, r.sourceId, r.version, r.hash]),
    );
    // Nothing is read twice but the two settings calls each part starts with.
    expect(h.server.calls.length).toBe(whole.server.calls.length + 2 * (parts.length - 1));
  });

  it('saves a page of records as one group', async () => {
    const h = quickBooksHarness();
    const groups: number[] = [];
    const putMany = h.rawStore.putMany.bind(h.rawStore);
    h.rawStore.putMany = async (list) => (groups.push(list.length), putMany(list));
    await runQuickBooksFirstLoad({ ...h.ctx, pageSize: 10 });
    expect(Math.max(...groups)).toBe(10);
  });

  it('reports progress per step and never logs or stores the realm ID outside the request path', async () => {
    const h = quickBooksHarness();
    await runQuickBooksFirstLoad({ ...h.ctx, pageSize: 10 });
    const steps = [...new Set(h.events.map((e) => e.step))];
    expect(steps).toEqual([
      'settings',
      ...QB_LIST_ENTITIES,
      ...QB_TRANSACTION_ENTITIES,
      'report:GeneralLedger',
      'report:ProfitAndLoss',
      'report:BalanceSheet',
    ]);
    const purchases = h.events.filter((e) => e.step === 'Purchase').map((e) => [e.status, e.count]);
    expect(purchases).toEqual([
      ['started', 0],
      ['progress', 10],
      ['progress', 20],
      ['done', 23],
    ]);
    const snapshot = progressSnapshot(QB_FIRST_LOAD_JOB, steps, h.events);
    expect(snapshot).toMatchObject({ finished: true, fraction: 1, stepCount: 21 });
    expect(JSON.stringify(h.events)).not.toContain(FAKE_REALM);
    expect(JSON.stringify(h.rawStore.all().map((r) => [r.objectType, r.sourceId]))).not.toContain(FAKE_REALM);
  });
});
