import { describe, expect, it } from 'vitest';
import { addMonths, loadWindow, monthEnd, monthsBetween, parseCents } from './money';
import { checkLedgerArithmetic, parseGeneralLedger, parseSummaryReport } from './reports';
import { ACC, practiceBooks } from '../testing/practice-books';

describe('money and months', () => {
  it('reads decimal strings as whole cents without floating point', () => {
    expect(parseCents('1,234.56')).toBe(123456);
    expect(parseCents('-362.07')).toBe(-36207);
    expect(parseCents('0.1')).toBe(10);
    expect(parseCents('.05')).toBe(5);
    expect(parseCents('19.99')).toBe(1999); // 19.99 * 100 is 1998.9999999999998 in floating point
    expect(parseCents('1.10')).toBe(110);
    expect(parseCents('200000')).toBe(20_000_000);
    expect(parseCents('12.340')).toBe(1234);
    for (const bad of ['', '  ', 'abc', '1.2.3', '12.345', null, undefined, '-'])
      expect(parseCents(bad)).toBeNull();
  });

  it('walks months and finds the load window', () => {
    expect(monthEnd('2024-02')).toBe('2024-02-29');
    expect(monthEnd('2026-11')).toBe('2026-11-30');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(monthsBetween('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    const now = Date.UTC(2026, 10, 19);
    const full = loadWindow(now, '2019-03-01');
    expect([full[0], full.at(-1), full.length]).toEqual(['2024-11', '2026-11', 25]);
    // A company younger than 24 months: its full history.
    expect(loadWindow(now, '2026-06-01')).toEqual([
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
    ]);
    expect(loadWindow(now, null)).toHaveLength(25);
  });
});

describe('GeneralLedger report → ledger lines with running balances', () => {
  const books = practiceBooks();
  const september = parseGeneralLedger(books.generalLedger('2026-09-01', '2026-09-30'));

  it('reads the header', () => {
    expect(september.header).toEqual({
      reportName: 'GeneralLedger',
      startDate: '2026-09-01',
      endDate: '2026-09-30',
      basis: 'Accrual',
      currency: 'USD',
      noData: false,
    });
    expect(september.skippedRows).toBe(0);
  });

  it('turns a bank account section into lines with running balances', () => {
    const checking = september.accounts.find((a) => a.accountId === ACC.checking);
    // Opening 200,000; June–August: 3 × (+9,000 − 2,000 − 30,000) and −50,000 to savings.
    expect(checking?.beginningBalanceCents).toBe(
      20_000_000 + 3 * (900_000 - 200_000 - 3_000_000) - 5_000_000,
    );
    expect(checking?.lines.map((l) => [l.date, l.txnType, l.name, l.amountCents])).toEqual([
      ['2026-09-07', 'Expense', 'SaaS North', -1_200_000],
      ['2026-09-10', 'Expense', 'Amazon Web Services', -200_000],
      ['2026-09-12', 'Payment', 'Atlas Robotics', 900_000],
      ['2026-09-16', 'Expense', 'SaaS North', -1_200_000],
      ['2026-09-25', 'Expense', 'Gusto', -3_000_000],
    ]);
    const first = checking?.lines[0];
    expect(first).toMatchObject({
      accountId: ACC.checking,
      accountName: 'Checking',
      lineIndex: 0,
      txnId: '310',
      nameId: '14',
      splitAccount: 'Software',
      splitAccountId: ACC.software,
      docNum: null,
      memo: null,
      balanceCents: (checking?.beginningBalanceCents ?? 0) - 1_200_000,
    });
    expect(checking?.endingBalanceCents).toBe(checking?.lines.at(-1)?.balanceCents);
    expect(checking?.totalCents).toBe(-4_700_000);
  });

  it('income and expense accounts have no beginning balance, and run from zero within the month', () => {
    const revenue = september.accounts.find((a) => a.accountId === ACC.subscriptions);
    expect(revenue).toMatchObject({
      beginningBalanceCents: null,
      totalCents: 900_000,
      endingBalanceCents: 900_000,
    });
    expect(revenue?.lines[0]).toMatchObject({ txnType: 'Invoice', docNum: '1004', balanceCents: 900_000 });
  });

  it('handles nested sections: a sub-account sits under its parent, and the parent total is not double-counted', () => {
    const ads = september.accounts.find((a) => a.accountId === ACC.ads);
    const marketing = september.accounts.find((a) => a.accountId === ACC.marketing);
    expect(ads).toMatchObject({ parents: ['Marketing'], totalCents: 150_000 });
    expect(ads?.lines).toHaveLength(1);
    // The parent has no postings of its own; "Total for Marketing with sub-accounts" is not its total.
    expect(marketing).toMatchObject({ parents: [], lines: [], totalCents: null });
  });

  it('keeps a balance-sheet account with no activity in the month (carried balance), and a multi-line split', () => {
    const savings = september.accounts.find((a) => a.accountId === ACC.savings);
    expect(savings).toMatchObject({
      beginningBalanceCents: 5_000_000,
      lines: [],
      endingBalanceCents: 5_000_000,
    });
    const november = parseGeneralLedger(books.generalLedger('2026-11-01', '2026-11-30'));
    const reclass = november.accounts
      .find((a) => a.accountId === ACC.checking)
      ?.lines.find((l) => l.txnId === '350');
    expect(reclass).toMatchObject({
      txnType: 'Journal Entry',
      splitAccount: '-Split-',
      splitAccountId: null,
      memo: 'Reclass',
    });
  });

  it('the data checks pass on good data and catch a broken total or running balance', () => {
    expect(checkLedgerArithmetic(september)).toEqual([]);
    const report = books.generalLedger('2026-09-01', '2026-09-30') as {
      Rows: {
        Row: {
          Rows: { Row: { ColData: { value: string }[] }[] };
          Summary: { ColData: { value: string }[] };
        }[];
      };
    };
    const checking = report.Rows.Row[0];
    if (!checking) throw new Error('no section');
    (checking.Summary.ColData[6] as { value: string }).value = '-46999.00';
    (checking.Rows.Row[3]?.ColData[7] as { value: string }).value = '1.00';
    const problems = checkLedgerArithmetic(parseGeneralLedger(report));
    expect(problems.map((p) => [p.accountName, p.kind])).toEqual([
      ['Checking', 'lines-do-not-add-up-to-total'],
      ['Checking', 'running-balance-does-not-follow'],
    ]);
    expect(problems[0]).toMatchObject({ expectedCents: -4_699_900, foundCents: -4_700_000 });
  });

  it('reads columns by key when their order differs, and an empty month', () => {
    const report = books.generalLedger('2026-09-01', '2026-09-30') as {
      Columns: { Column: unknown[] };
      Rows: {
        Row: {
          Header?: unknown;
          Rows?: { Row: { ColData?: unknown[] }[] };
          Summary?: { ColData: unknown[] };
        }[];
      };
    };
    // Swap the Amount and Balance columns everywhere.
    const swap = (list: unknown[] | undefined) => {
      if (list && list.length === 8) [list[6], list[7]] = [list[7], list[6]];
    };
    swap(report.Columns.Column);
    const visit = (rows: typeof report.Rows.Row) => {
      for (const row of rows) {
        swap((row as { ColData?: unknown[] }).ColData);
        swap(row.Summary?.ColData);
        if (row.Rows) visit(row.Rows.Row as typeof report.Rows.Row);
      }
    };
    visit(report.Rows.Row);
    expect(parseGeneralLedger(report).accounts.find((a) => a.accountId === ACC.checking)?.totalCents).toBe(
      -4_700_000,
    );

    const empty = parseGeneralLedger(practiceBooks().generalLedger('2020-01-01', '2020-01-31'));
    expect(empty).toMatchObject({ accounts: [], skippedRows: 0, header: { noData: true } });
    expect(parseGeneralLedger({})).toMatchObject({ accounts: [], skippedRows: 0 });
  });
});

describe('ProfitAndLoss and BalanceSheet reports → totals (double-check only)', () => {
  const books = practiceBooks();

  it('reads the profit and loss: accounts, group totals, and never mixes the two', () => {
    const october = parseSummaryReport(books.profitAndLoss('2026-10-01', '2026-10-31'));
    expect(october.byAccount).toEqual({
      [ACC.subscriptions]: 900_000,
      [ACC.hosting]: 200_000,
      [ACC.payroll]: 3_000_000,
      [ACC.ads]: 150_000,
      [ACC.legal]: 1_080_000,
      [ACC.uncategorized]: 45_000,
      [ACC.interest]: 12_550,
    });
    expect(october.totals).toEqual({
      Income: 900_000,
      COGS: 200_000,
      GrossProfit: 700_000,
      Expenses: 4_275_000,
      NetOperatingIncome: -3_575_000,
      OtherIncome: 12_550,
      NetOtherIncome: 12_550,
      NetIncome: -3_562_450,
    });
    const accounts = october.rows.filter((r) => r.kind === 'account');
    expect(accounts.every((r) => r.accountId !== null)).toBe(true);
    expect(accounts.find((r) => r.accountId === ACC.legal)).toMatchObject({
      group: 'Expenses',
      path: ['Expenses'],
      label: 'Legal',
    });
    expect(october.skippedRows).toBe(0);
  });

  it('reads the balance sheet: bank accounts, nested totals, and it balances', () => {
    const october = parseSummaryReport(books.balanceSheet('2026-10-01', '2026-10-31'));
    expect(october.totals.BankAccounts).toBe(
      (october.byAccount[ACC.checking] ?? 0) + (october.byAccount[ACC.savings] ?? 0),
    );
    expect(october.byAccount[ACC.savings]).toBe(5_012_550);
    expect(october.totals.TotalAssets).toBe(october.totals.TotalLiabilitiesAndEquity);
    expect(october.byAccount[ACC.card]).toBe(5 * 150_000);
    const checking = october.rows.find((r) => r.accountId === ACC.checking);
    expect(checking).toMatchObject({
      kind: 'account',
      group: 'BankAccounts',
      path: ['ASSETS', 'Current Assets', 'Bank Accounts'],
    });
    expect(october.header).toMatchObject({ reportName: 'BalanceSheet', endDate: '2026-10-31' });
  });
});
