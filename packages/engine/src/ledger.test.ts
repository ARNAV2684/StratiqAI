// S8.2.1, S8.2.2, S8.2.5 · Cash, the four burns and the profit and loss view, each shown on a few rows.
import { describe, expect, it } from 'vitest';
import {
  computeBurns,
  computeCash,
  computeDataChecks,
  computeLedgerNotices,
  computePnl,
  computeUncategorised,
  findLookAlikes,
} from './ledger';
import { ACCOUNTS, ledger } from './test/builders';

const MONTH = ['2026-01'];

describe('cash (S8.2.1)', () => {
  it("adds the bank accounts' last running balances; cards and loans are never cash", () => {
    const { lines, post } = ledger();
    post('2026-01-02', { checking: 1000, equity: 1000 });
    post('2026-01-10', { checking: -300, savings: 300 });
    post('2026-01-12', { card: 50, rent: 50 });
    post('2026-01-20', { checking: 500, loan: 500 });
    const cash = computeCash(ACCOUNTS, lines, '2026-01-31', MONTH);
    expect(cash.available.value).toBe(150_000);
    expect(cash.monthEnd['2026-01']!.value).toBe(150_000);
    // By account, not by position: the engine orders accounts by ID (shorter IDs first).
    expect(Object.fromEntries(cash.byAccount.map((a) => [a.account_id, a.balance_cents]))).toEqual({
      'qb:account:checking': 120_000,
      'qb:account:savings': 30_000,
    });
    expect(cash.available.sources).toHaveLength(2);
  });

  it('carries a balance through a quiet month and keeps a real negative', () => {
    const { lines, post } = ledger();
    post('2026-01-02', { checking: -250, rent: 250 });
    const cash = computeCash(ACCOUNTS, lines, '2026-03-31', ['2026-01', '2026-02', '2026-03']);
    expect(cash.monthEnd['2026-02']!.value).toBe(-25_000);
    expect(cash.available.value).toBe(-25_000);
  });

  it('leaves out an account with no line yet (unknown, never zero) and ignores later lines', () => {
    const { lines, post } = ledger();
    post('2026-01-02', { checking: 100, sales: 100 });
    post('2026-02-02', { savings: 900, equity: 900 });
    const cash = computeCash(ACCOUNTS, lines, '2026-01-31', MONTH);
    expect(cash.byAccount).toHaveLength(1);
    expect(cash.available.value).toBe(10_000);
  });
});

describe("the four burns (S8.2.2, owner's Q7)", () => {
  const build = () => {
    const l = ledger();
    l.post('2026-01-03', { checking: -4500, rent: 4500 }); // operating payment
    l.post('2026-01-05', { card: 800, hosting: 800 }); // card purchase: counts now
    l.post('2026-01-06', { checking: -600, card: -600 }); // paying the card: counts as nothing
    l.post('2026-01-08', { checking: -7000, equipment: 7000 }); // an asset: cash, not an expense
    l.post('2026-01-10', { checking: -10000, savings: 10000 }); // own-account transfer
    l.post('2026-01-15', { checking: -3300, loan: -3000, 'interest-paid': 300 }); // loan payment
    l.post('2026-01-18', { checking: -1500, equity: -1500 }); // owner distribution
    l.post('2026-01-20', { checking: 9660, sales: 10000, fees: 340 }); // Stripe payout: sales less fees
    l.post('2026-01-21', { checking: 50000, equity: 50000 }); // investment
    l.post('2026-01-22', { checking: 20000, loan: 20000 }); // loan proceeds
    l.post('2026-01-25', { rent: 0, ads: 2000, payables: 2000 }); // a bill, not yet paid
    l.post('2026-01-28', { checking: -1250, penalties: 1250 }); // an Other Expense
    l.post('2026-01-31', { savings: 40, 'interest-earned': 40 }); // bank interest
    return l.lines;
  };
  const lines = build();
  const burns = computeBurns(ACCOUNTS, lines, MONTH)['2026-01']!;
  const pnl = computePnl(ACCOUNTS, lines, [], MONTH)['2026-01']!;

  it('Gross Burn = COGS + Expenses, accrual; Other Expenses left out', () => {
    // hosting 800 + fees 340 + rent 4,500 + ads 2,000 (unpaid bill) + interest 300
    expect(pnl.grossBurn.value).toBe(794_000);
    expect(pnl.otherExpenses.value).toBe(125_000);
  });

  it('Cash Burn = all money out, with loan principal, interest and owner payouts; no card payments or transfers', () => {
    // operating: rent 4,500 + card purchase 800 + penalty 1,250
    expect(burns.operatingCashOutflows.value).toBe(655_000);
    // financing: loan 3,300 + distribution 1,500
    expect(burns.financingOutflows.value).toBe(480_000);
    // investing: equipment 7,000 (ADR-0102)
    expect(burns.investingOutflows.value).toBe(700_000);
    expect(burns.cashBurn.value).toBe(1_835_000);
    expect(burns.cardPayments.value).toBe(60_000);
    expect(burns.cardPurchases).toBe(80_000);
  });

  it('Cash Revenue = money in, without transfers and financing; a payout is one net inflow', () => {
    expect(burns.cashRevenue.value).toBe(966_000 + 4_000);
    expect(burns.financingInflows.value).toBe(7_000_000);
  });

  it('Operating Net Burn leaves all financing and investing out; Net Cash Burn = Cash Burn − Cash Revenue', () => {
    expect(burns.operatingNetBurn.value).toBe(655_000 - 970_000);
    expect(burns.netCashBurn.value).toBe(1_835_000 - 970_000);
  });

  it('ties back to the bank: change in cash = −Net Cash Burn + financing in + card purchases − card payments', () => {
    const cash = computeCash(ACCOUNTS, lines, '2026-01-31', MONTH).available.value;
    expect(cash).toBe(
      -burns.netCashBurn.value +
        burns.financingInflows.value +
        burns.cardPurchases -
        burns.cardPayments.value,
    );
  });

  it('keeps a month where more came in than went out as a negative burn', () => {
    const l = ledger();
    l.post('2026-01-05', { checking: 5000, sales: 5000 });
    l.post('2026-01-06', { checking: -1000, rent: 1000 });
    const b = computeBurns(ACCOUNTS, l.lines, MONTH)['2026-01']!;
    expect(b.operatingNetBurn.value).toBe(-400_000);
    expect(b.netCashBurn.value).toBe(-400_000);
  });

  it('counts a card settlement booked straight to an expense (no card account): ADR-0050', () => {
    const l = ledger();
    l.post('2026-01-09', { checking: -4047.27, hosting: 4047.27 }, 'brex');
    expect(computeBurns(ACCOUNTS, l.lines, MONTH)['2026-01']!.cashBurn.value).toBe(404_727);
  });

  it('treats a card refund as fewer purchases, and a vendor refund into the bank as money in', () => {
    const l = ledger();
    l.post('2026-01-05', { card: 500, ads: 500 });
    l.post('2026-01-07', { card: -120, ads: -120 });
    l.post('2026-01-09', { checking: 480, rent: -480 });
    const b = computeBurns(ACCOUNTS, l.lines, MONTH)['2026-01']!;
    expect(b.cashBurn.value).toBe(38_000);
    expect(b.cashRevenue.value).toBe(48_000);
  });

  it('counts equipment as investing money: in Cash Burn and Cash Revenue, out of Operating Net Burn (ADR-0102)', () => {
    const l = ledger();
    l.post('2026-01-04', { checking: -6000, equipment: 6000 }); // a machine bought from the bank
    l.post('2026-01-05', { card: 1200, equipment: 1200 }); // a laptop on the card: counts when charged
    l.post('2026-01-06', { checking: -1200, card: -1200 }); // paying the card: counts as nothing
    l.post('2026-01-07', { checking: -2000, rent: 2000 });
    l.post('2026-01-20', { checking: 900, equipment: -900 }); // an old machine sold
    const b = computeBurns(ACCOUNTS, l.lines, MONTH)['2026-01']!;
    expect(b.investingOutflows.value).toBe(720_000);
    expect(b.investingInflows.value).toBe(90_000);
    expect(b.operatingCashOutflows.value).toBe(200_000);
    expect(b.operatingCashInflows.value).toBe(0);
    expect(b.cashBurn.value).toBe(920_000);
    expect(b.cashRevenue.value).toBe(90_000);
    expect(b.operatingNetBurn.value).toBe(200_000);
    expect(b.netCashBurn.value).toBe(830_000);
    expect(b.cashRevenueByCustomer.reduce((sum, c) => sum + c.value, 0)).toBe(b.cashRevenue.value);
    const cash = computeCash(ACCOUNTS, l.lines, '2026-01-31', MONTH).available.value;
    expect(cash).toBe(-b.netCashBurn.value + b.cardPurchases - b.cardPayments.value);
  });

  it('counts a setup entry as nothing, and leaves non-USD and deleted lines out', () => {
    const l = ledger();
    l.post('2026-01-01', { checking: 150000, opening: 150000 }, null, { is_opening_balance: true });
    l.post('2026-01-05', { ads: 1800, payables: 1800 }, 'lisbon', { currency: 'eur' });
    l.post('2026-01-06', { checking: -100, rent: 100 }, null, { deleted_at: '2026-01-07T00:00:00Z' });
    const b = computeBurns(ACCOUNTS, l.lines, MONTH)['2026-01']!;
    const p = computePnl(ACCOUNTS, l.lines, [], MONTH)['2026-01']!;
    expect([b.cashBurn.value, b.cashRevenue.value, b.financingInflows.value, p.grossBurn.value]).toEqual([
      0, 0, 0, 0,
    ]);
    const notices = computeLedgerNotices(ACCOUNTS, l.lines);
    expect(notices.openingBalanceTxnIds).toHaveLength(1);
    expect(notices.nonUsdLineIds).toHaveLength(2);
    expect(computeCash(ACCOUNTS, l.lines, '2026-01-31', MONTH).available.value).toBe(15_000_000);
  });
});

describe('profit and loss view (S8.2.5)', () => {
  it("splits by account type, by the founder's own categories and by vendor", () => {
    const l = ledger();
    l.post('2026-01-05', { checking: 9000, sales: 9000 });
    l.post('2026-01-06', { checking: -800, hosting: 800 }, 'v1');
    l.post('2026-01-07', { checking: -3000, ads: 3000 }, 'v2');
    l.post('2026-01-08', { checking: -500, ads: 500 });
    const p = computePnl(
      ACCOUNTS,
      l.lines,
      [{ id: 'v1', name: 'Cloudharbor' } as never, { id: 'v2', name: 'Adwell' } as never],
      MONTH,
    )['2026-01']!;
    expect([p.income.value, p.cogs.value, p.expenses.value, p.netIncome]).toEqual([
      900_000, 80_000, 350_000, 470_000,
    ]);
    expect(p.byCategory.map((c) => [c.name, c.value])).toEqual([
      ['ads', 350_000],
      ['hosting', 80_000],
    ]);
    expect(Object.fromEntries(p.byVendor.map((v) => [v.name, v.value]))).toEqual({
      'no vendor': 50_000,
      Cloudharbor: 80_000,
      Adwell: 300_000,
    });
    // Every total is the sum of the lines it names.
    const amount = new Map(l.lines.map((x) => [x.id, x.amount_cents]));
    expect(p.expenses.sources.reduce((a, id) => a + amount.get(id)!, 0)).toBe(p.expenses.value);
  });
});

describe('possible duplicates (L14: 10 days)', () => {
  it('flags the same party and amount 9 days apart, not 12, and never different amounts', () => {
    const l = ledger();
    l.post('2026-05-07', { checking: -12000, ads: 12000 }, 'saas-north');
    l.post('2026-05-16', { savings: -12000, ads: 12000 }, 'saas-north'); // from the other bank, 9 days on
    l.post('2026-07-06', { checking: -4000, rent: 4000 }, 'legal');
    l.post('2026-07-18', { checking: -4000, rent: 4000 }, 'legal'); // 12 days: not flagged
    l.post('2026-09-01', { checking: -18000, rent: 18000 }, 'cooley');
    l.post('2026-09-03', { checking: -9000, rent: 9000 }, 'cooley'); // different amounts
    l.post('2026-09-05', { checking: -700, rent: 700 });
    l.post('2026-09-06', { checking: -700, rent: 700 }); // nobody named
    const found = findLookAlikes(ACCOUNTS, l.lines);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ counterparty_id: 'saas-north', amount_cents: 1_200_000, days_apart: 9 });
    // Both stay in every sum (ADR-0056).
    expect(computeBurns(ACCOUNTS, l.lines, ['2026-05'])['2026-05']!.cashBurn.value).toBe(2_400_000);
  });

  it('flags a pair exactly 10 days apart and not 11', () => {
    const l = ledger();
    l.post('2026-05-01', { checking: -500, rent: 500 }, 'a');
    l.post('2026-05-11', { checking: -500, rent: 500 }, 'a');
    l.post('2026-06-01', { checking: -500, rent: 500 }, 'b');
    l.post('2026-06-12', { checking: -500, rent: 500 }, 'b');
    expect(findLookAlikes(ACCOUNTS, l.lines).map((d) => d.counterparty_id)).toEqual(['a']);
  });
});

describe('uncategorised notice and data checks', () => {
  it("flags strictly more than 10% of a month's transactions", () => {
    const l = ledger();
    for (let i = 1; i <= 9; i += 1) l.post(`2026-01-0${i}`, { checking: -10, rent: 10 });
    l.post('2026-01-20', { checking: -10, uncategorised: 10 });
    for (let i = 1; i <= 8; i += 1) l.post(`2026-02-0${i}`, { checking: -10, rent: 10 });
    l.post('2026-02-20', { checking: -10, uncategorised: 10 });
    const u = computeUncategorised(ACCOUNTS, l.lines, ['2026-01', '2026-02']);
    expect([u['2026-01']!.shareBp, u['2026-01']!.flagged]).toEqual([1000, false]); // exactly 10%: no flag
    expect([u['2026-02']!.shareBp, u['2026-02']!.flagged]).toEqual([1111, true]);
  });

  it('finds a line that does not add up to the running balance, and totals that differ from QuickBooks', () => {
    const l = ledger();
    l.post('2026-01-05', { checking: 1000, sales: 1000 });
    l.post('2026-01-06', { checking: -200, rent: 200 });
    l.lines.find((x) => x.txn_date === '2026-01-06' && x.account_id === 'qb:account:checking')!.amount_cents =
      -28_980_696;
    const cash = computeCash(ACCOUNTS, l.lines, '2026-01-31', MONTH);
    const pnl = computePnl(ACCOUNTS, l.lines, [], MONTH);
    const total = (report: string, row_key: string, amount_cents: number) =>
      ({
        id: `${report}:${row_key}`,
        report,
        month: '2026-01',
        row_key,
        amount_cents,
        currency: 'usd',
        deleted_at: null,
      }) as never;
    const checks = computeDataChecks(
      ACCOUNTS,
      l.lines,
      [
        total('ProfitAndLoss', 'total_income', 100_000),
        total('ProfitAndLoss', 'total_expenses', 25_000),
        total('BalanceSheet', 'total_bank_accounts', 90_000),
      ],
      pnl,
      cash,
      MONTH,
    );
    expect(checks.rollForwardBreaks).toHaveLength(1);
    expect(checks.rollForwardBreaks[0]).toMatchObject({
      expected_cents: 100_000 - 28_980_696,
      actual_cents: 80_000,
    });
    expect(checks.pnlMismatches.map((m) => m.row_key)).toEqual(['total_expenses']);
    expect(checks.cashMismatches).toHaveLength(1);
  });

  describe('a new financial year: QuickBooks starts income and expense accounts again from zero (section 13)', () => {
    /** Sales and rent once a month for the months given; both start again from zero in `restart`. */
    const books = (months: string[], restart: string) => {
      const l = ledger();
      for (const month of months) l.post(`${month}-05`, { checking: 700, sales: 1000, rent: 300 });
      for (const account of ['sales', 'rent']) restartAt(l.lines, account, restart);
      return l.lines;
    };
    type Lines = ReturnType<typeof ledger>['lines'];
    const of = (lines: Lines, account: string) =>
      lines.filter((x) => x.account_id === `qb:account:${account}`);
    const restartAt = (lines: Lines, account: string, month: string) => {
      const rows = of(lines, account);
      const first = rows.findIndex((x) => x.txn_date.startsWith(month));
      const before = rows[first - 1]!.balance_cents;
      for (const row of rows.slice(first)) row.balance_cents -= before;
    };
    const breaks = (lines: Lines) =>
      computeDataChecks(
        ACCOUNTS,
        lines,
        [],
        computePnl(ACCOUNTS, lines, [], []),
        computeCash(ACCOUNTS, lines, '2026-12-31', []),
        [],
      ).rollForwardBreaks.map((b) => [
        b.account_id.replace('qb:account:', ''),
        lines.find((x) => x.id === b.line_id)!.txn_date,
      ]);

    it('is no gap in January', () => {
      expect(breaks(books(['2025-11', '2025-12', '2026-01', '2026-02'], '2026-01'))).toEqual([]);
    });

    it('is no gap for a year that starts in April', () => {
      expect(breaks(books(['2026-02', '2026-03', '2026-04', '2026-05'], '2026-04'))).toEqual([]);
    });

    it('is no gap when the first entry of the year comes later than its first month', () => {
      const lines = books(['2025-11', '2025-12', '2026-03'], '2026-03');
      expect(breaks(lines)).toEqual([]);
    });

    it('still flags an account that starts again in another month than the rest', () => {
      const lines = books(['2025-12', '2026-01', '2026-02', '2026-03'], '2026-01');
      restartAt(lines, 'rent', '2026-03');
      expect(breaks(lines)).toEqual([['rent', '2026-03-05']]);
    });

    it('still flags a balance that does not start from exactly zero', () => {
      const lines = books(['2025-12', '2026-01'], '2026-01');
      of(lines, 'rent')[1]!.balance_cents += 1;
      expect(breaks(lines)).toEqual([['rent', '2026-01-05']]);
    });

    it('still flags a bank account: its balance carries over the new year', () => {
      const lines = books(['2025-12', '2026-01'], '2026-01');
      restartAt(lines, 'checking', '2026-01');
      expect(breaks(lines)).toEqual([['checking', '2026-01-05']]);
    });
  });

  it("checks our net income against QuickBooks' own net income line (S8.2.5)", () => {
    const l = ledger();
    l.post('2026-01-05', { checking: 1000, sales: 1000 });
    l.post('2026-01-06', { checking: -200, rent: 200 });
    const cash = computeCash(ACCOUNTS, l.lines, '2026-01-31', MONTH);
    const pnl = computePnl(ACCOUNTS, l.lines, [], MONTH);
    const netIncome = (amount_cents: number) =>
      ({
        id: 'ProfitAndLoss:net_income',
        report: 'ProfitAndLoss',
        month: '2026-01',
        row_key: 'net_income',
        amount_cents,
        currency: 'usd',
        deleted_at: null,
      }) as never;
    const check = (amount_cents: number) =>
      computeDataChecks(ACCOUNTS, l.lines, [netIncome(amount_cents)], pnl, cash, MONTH).pnlMismatches;
    expect(check(80_000)).toEqual([]);
    expect(check(79_999)).toEqual([
      {
        month: '2026-01',
        row_key: 'net_income',
        ledger_cents: 80_000,
        report_cents: 79_999,
        report_row_id: 'ProfitAndLoss:net_income',
      },
    ]);
  });
});
