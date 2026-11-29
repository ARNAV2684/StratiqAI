// S8.5.2 · Northstar: the Drive sample company with planted problems. The engine must flag each one and
// never silently absorb it: the numbers stay as the books say, and a warning says what is wrong.
//
// What each problem is, where it sits in the source, and how the engine flags it:
// fixtures/northstar/notes.md. Arnav, 29 Nov 2026: "Each mistake + its MRR". Every expected figure below
// is read off the Drive files themselves (the bank exports, QuickBooks' own reports, the sample's
// month-by-month sheet), never worked out the way the engine works it out.
import { describe, expect, it } from 'vitest';
import { computeCore } from './index';
import { loadFixtures } from './test/load-fixtures';
import { loadBrokenAmounts, loadReconciliation } from './test/northstar';

const inputs = loadFixtures('northstar');
const run = computeCore(inputs, { asOf: inputs.company.data_as_of });
const accountName = new Map(inputs.accounts.map((a) => [a.id, a.name]));
const partyName = new Map(inputs.counterparties.map((c) => [c.id, c.name]));
const lineById = new Map(inputs.ledgerLines.map((l) => [l.id, l]));
/** `<account name>#<position in its section>`, the way the independent list names a line. */
const place = (lineId: string) => {
  const line = lineById.get(lineId)!;
  return `${accountName.get(line.account_id)}#${line.line_order}`;
};
const banksOf = (txnId: string) =>
  [
    ...new Set(
      inputs.ledgerLines
        .filter((l) => l.txn_id === txnId && accountName.get(l.account_id)!.match(/Mercury|Chase/))
        .map((l) => accountName.get(l.account_id)),
    ),
  ].join('+');
const lookAlikes = run.lookAlikes.map((l) => ({
  vendor: partyName.get(l.counterparty_id),
  dollars: l.amount_cents / 100,
  earlier: `${l.earlier_date} ${banksOf(l.earlier_txn_id)}`,
  later: `${l.date} ${banksOf(l.txn_id)}`,
}));
const category = (month: string, name: string) =>
  run.pnl[month]!.byCategory.find((c) => c.name === name)?.value ?? 0;

describe('Northstar: about 60 broken QuickBooks amounts', () => {
  const planted = loadBrokenAmounts().map((p) => `${p.account}#${p.position}`);
  const flagged = new Set(run.dataChecks.rollForwardBreaks.map((b) => place(b.line_id)));

  it('has the 58 broken amounts the independent list found', () => {
    expect(planted).toHaveLength(58);
  });

  it("flags 56 as a broken running balance (a High data check): all but the two accounts' first lines", () => {
    const missed = planted.filter((p) => !flagged.has(p));
    // An account's first line has no earlier balance to check it against (rules.md section 13).
    expect(missed).toEqual(['Accounts Receivable (A/R)#1', 'Subscription Revenue#1']);
    expect(run.dataChecks.rollForwardBreaks).toHaveLength(56);
  });

  it('flags no line that is not on the list', () => {
    const list = new Set(planted);
    expect([...flagged].filter((p) => !list.has(p))).toEqual([]);
  });

  it("still catches Subscription Revenue's first line: August 2025 income differs from QuickBooks' own report", () => {
    const august = run.dataChecks.pnlMismatches.find(
      (m) => m.month === '2025-08' && m.row_key === 'total_income',
    );
    // QuickBooks' Profit and Loss by Month: Total for Income, Aug 2025 = $2,700.
    expect(august).toMatchObject({ report_cents: 270_000 });
    expect(august!.ledger_cents).not.toBe(270_000);
  });

  it("can't check A/R's first line: nothing else reads A/R, so it is the one planted amount no warning names", () => {
    expect(flagged.has('Accounts Receivable (A/R)#1')).toBe(false);
  });

  it("flags every month's income as different from QuickBooks' own report, and keeps the ledger's figure", () => {
    const incomeMonths = run.dataChecks.pnlMismatches
      .filter((m) => m.row_key === 'total_income')
      .map((m) => m.month);
    expect(incomeMonths).toEqual(run.months.complete);
    // July 2026's broken revenue lines are summed as exported, not repaired: income is not QuickBooks' $16,100.
    expect(run.pnl['2026-07']!.income.value).not.toBe(1_610_000);
    // The spending side is not broken: no expense total differs.
    expect(
      run.dataChecks.pnlMismatches.filter((m) => !['total_income', 'net_income'].includes(m.row_key)),
    ).toEqual([]);
  });
});

describe('Northstar: purchases paid twice, once from each bank', () => {
  it('flags the Apple Store purchase ($8,200 from Mercury and from Chase, 25 Mar 2026)', () => {
    expect(lookAlikes).toContainEqual({
      vendor: 'Apple Store',
      dollars: 8200,
      earlier: '2026-03-25 Chase Operating Reserve',
      later: '2026-03-25 Mercury Checking',
    });
  });

  it('flags the SaaS North sponsorship ($12,000 from Mercury on 7 May, from Chase on 16 May 2026)', () => {
    expect(lookAlikes).toContainEqual({
      vendor: 'SaaS North',
      dollars: 12000,
      earlier: '2026-05-07 Mercury Checking',
      later: '2026-05-16 Chase Operating Reserve',
    });
  });

  it('still counts both payments: they are flagged, not removed (ADR-0056)', () => {
    // QuickBooks' Profit and Loss by Month: Equipment, Mar 2026 = $16,400; Advertising and Marketing, May 2026 = $28,750.
    expect(category('2026-03', 'Equipment')).toBe(1_640_000);
    expect(category('2026-05', 'Advertising and Marketing')).toBe(2_875_000);
  });
});

describe('Northstar: a failed $3,500 payment still counted', () => {
  it('flags the failed Blue Peak Engineering payment (3 Jul 2026) against its retry (5 Jul 2026)', () => {
    expect(lookAlikes).toContainEqual({
      vendor: 'Blue Peak Engineering',
      dollars: 3500,
      earlier: '2026-07-03 Mercury Checking',
      later: '2026-07-05 Mercury Checking',
    });
  });

  it('still counts it, as the books do', () => {
    // QuickBooks' Profit and Loss by Month: Contractor Expense, Jul 2026 = $27,925 (both $3,500 payments in it).
    expect(category('2026-07', 'Contractor Expense')).toBe(2_792_500);
  });

  it('flags exactly four look-alike pairs: the three above and two AWS charges a day apart (notes.md)', () => {
    expect(lookAlikes).toHaveLength(4);
    expect(lookAlikes).toContainEqual({
      vendor: 'Amazon Web Services',
      dollars: 950,
      earlier: '2025-12-04 Mercury Checking',
      later: '2025-12-05 Mercury Checking',
    });
  });
});

describe('Northstar: a $500 refund taken twice', () => {
  // Stripe refunded $500 of Delta Commerce's April payment on 18 Apr 2026 and took it out of the April
  // payout ($16,402.30 = $17,500 − $597.70 fees − $500). The books then pay the same $500 out of Mercury
  // again on 18 Apr 2026 ("STRIPE REFUND DELTA COMMERCE"). Arnav, 29 Nov 2026: "Add that check now".
  it('flags the Stripe refund against the bank payment that repeats it', () => {
    expect(
      run.doubleRefunds.map((d) => ({
        dollars: d.amount_cents / 100,
        refundDate: d.refund_date,
        bankDate: d.date,
        bank: banksOf(d.txn_id),
        daysApart: d.days_apart,
      })),
    ).toEqual([
      {
        dollars: 500,
        refundDate: '2026-04-18',
        bankDate: '2026-04-18',
        bank: 'Mercury Checking',
        daysApart: 0,
      },
    ]);
  });

  it('still counts the bank payment, as the books do', () => {
    // QuickBooks' Profit and Loss by Month: Customer Refunds, Apr 2026 = $500.
    expect(category('2026-04', 'Customer Refunds')).toBe(50_000);
  });
});

describe('Northstar: cash below zero from March 2026', () => {
  it('keeps every month-end from March 2026 below zero, never floored at zero (OQ12)', () => {
    const belowZero = Object.entries(run.cash.monthEnd)
      .filter(([, v]) => v.value < 0)
      .map(([m]) => m);
    expect(belowZero).toEqual(['2026-03', '2026-04', '2026-05', '2026-06', '2026-07']);
    // QuickBooks' running balances on 31 Mar 2026: Mercury −$57,117.85, Chase $50,154.04.
    expect(run.cash.monthEnd['2026-03']!.value).toBe(-5_711_785 + 5_015_404);
  });

  it('says "out of cash now" in Base, Best and Worst, and current runway is zero', () => {
    // QuickBooks' running balances on 31 Jul 2026: Mercury −$258,453.85, Chase $29,137.72.
    expect(run.cash.available.value).toBe(-25_845_385 + 2_913_772);
    for (const s of ['base', 'best', 'worst'] as const)
      expect(run.forecast.scenarios![s]!.projectedRunway.status).toBe('out_of_cash_now');
    expect(run.forecast.currentRunway.monthsX100).toBe(0);
  });
});

describe("Northstar: MRR against the sample's own month-by-month sheet", () => {
  const sheet = loadReconciliation();

  it('matches Active MRR in all 12 months, August 2025 to July 2026', () => {
    expect(sheet.map((s) => s.month)).toEqual(run.months.complete);
    expect(sheet.map((s) => [s.month, run.mrr[s.month]!.total])).toEqual(
      sheet.map((s) => [s.month, s.activeMrr]),
    );
  });

  it('matches expansion, contraction and churn: Atlas up in Feb, Cobalt gone in Apr, Delta down in Jun, Ion gone in Jul', () => {
    const ours = (m: string) => run.mrrMovements[m]!;
    expect(
      sheet.map((s) => [
        s.month,
        ours(s.month).expansionMrr,
        ours(s.month).contractionMrr,
        ours(s.month).churnedMrr,
      ]),
    ).toEqual(sheet.map((s) => [s.month, s.expansionMrr, s.contractionMrr, s.churnedMrr]));
  });

  it('matches new MRR every month', () => {
    expect(sheet.map((s) => [s.month, run.mrrMovements[s.month]!.newMrr])).toEqual(
      sheet.map((s) => [s.month, s.newMrr]),
    );
  });
});

describe("Northstar: our MRR against Stripe's own figure (S8.6.1)", () => {
  // Read off the Drive's Stripe exports: the subscriptions' Amount column, and July 2026's invoices.
  const gaps = Object.fromEntries(run.stripeMrr.parts.map((p) => [`${p.name} ${p.reason}`, p.cents / 100]));

  it("takes Stripe's figure from the subscriptions: every active plan's amount, the annual one ÷ 12", () => {
    // 1,800 + 900 + 1,800 + 900 + 3,500 + 1,800 + 900 + 3,500 + 900 + 14,400 ÷ 12.
    expect(run.stripeMrr.stripeStyleMrr / 100).toBe(17_200);
  });

  it('explains Atlas Robotics: it pays $2,400 a month, its subscription still says the $1,800 Growth plan', () => {
    expect(gaps['Atlas Robotics price']).toBe(1_800 - 2_400);
  });

  it("explains Delta Commerce's June downgrade the same way: invoiced $1,300 against the $1,800 plan", () => {
    expect(gaps['Delta Commerce price']).toBe(1_800 - 1_300);
  });

  it('has no other gap, and the reasons add up to the whole gap', () => {
    expect(Object.keys(gaps).sort()).toEqual(['Atlas Robotics price', 'Delta Commerce price']);
    expect(run.stripeMrr.parts.reduce((a, p) => a + p.cents, 0)).toBe(run.stripeMrr.gapCents);
    expect(run.stripeMrr.gapCents / 100).toBe(17_200 - run.stripeMrr.ourMrr / 100);
  });
});
