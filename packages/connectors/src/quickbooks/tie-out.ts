import { actionItem, type ActionItemDescriptor } from '../shared/items';
import type { QbCleanBatch, QbReportRowKey } from './clean';

/**
 * S7.5 · The tie-out: proof that our cleaned ledger matches QuickBooks' own reports, month by month.
 * Pure, on the cleaned rows.
 *
 * - Profit and Loss: the sum of each month's ledger lines by account type (income, cost of goods sold,
 *   expenses, other income, other expenses) and the net, against QuickBooks' totals for that month.
 *   A ledger line is signed as its account's section shows it, so a type's lines add up to its total.
 * - Balance Sheet: each bank account's month-end balance (the running balance after its last line up to
 *   that month) against QuickBooks' figure for that account. A bank with no line yet in our window has
 *   no balance we can know, and is skipped, not guessed.
 *
 * Every difference is in cents and must be zero. A gap raises one High "data check failed" item per
 * month (S7.5.2); the numbers are never changed to match.
 */

export interface TieOutCheck {
  month: string;
  report: 'ProfitAndLoss' | 'BalanceSheet';
  /** `total_income` … `net_income`, or `account` with `accountId` for a bank account. */
  rowKey: QbReportRowKey;
  accountId: string | null;
  oursCents: number;
  quickBooksCents: number;
  /** ours − QuickBooks'. */
  gapCents: number;
}

export interface TieOutResult {
  checks: TieOutCheck[];
  gaps: TieOutCheck[];
  /** Banks skipped because our window holds no line for them yet (their balance is carried in). */
  skipped: { month: string; accountId: string; reason: string }[];
}

const P_AND_L: [QbReportRowKey, string[]][] = [
  ['total_income', ['Income']],
  ['total_cogs', ['Cost of Goods Sold']],
  ['total_expenses', ['Expense']],
  ['total_other_income', ['Other Income']],
  ['total_other_expenses', ['Other Expense']],
];

export function tieOutQuickBooks(rows: QbCleanBatch): TieOutResult {
  const typeOf = new Map(rows.qb_accounts.map((a) => [a.id, a.account_type]));
  const live = rows.qb_ledger_lines.filter((l) => l.deleted_at === null && l.currency === 'usd');
  const checks: TieOutCheck[] = [];
  const skipped: TieOutResult['skipped'] = [];
  const add = (c: Omit<TieOutCheck, 'gapCents'>) =>
    checks.push({ ...c, gapCents: c.oursCents - c.quickBooksCents });

  const months = [...new Set(rows.qb_report_totals.map((t) => t.month))].sort();
  for (const month of months) {
    const reported = rows.qb_report_totals.filter((t) => t.month === month && t.deleted_at === null);
    const inMonth = live.filter((l) => l.txn_date.slice(0, 7) === month);

    // Profit and Loss.
    const sums = new Map<QbReportRowKey, number>();
    for (const [key, types] of P_AND_L)
      sums.set(
        key,
        inMonth
          .filter((l) => types.includes(typeOf.get(l.account_id) ?? ''))
          .reduce((n, l) => n + l.amount_cents, 0),
      );
    const net =
      (sums.get('total_income') ?? 0) -
      (sums.get('total_cogs') ?? 0) -
      (sums.get('total_expenses') ?? 0) +
      (sums.get('total_other_income') ?? 0) -
      (sums.get('total_other_expenses') ?? 0);
    sums.set('net_income', net);
    for (const t of reported.filter((r) => r.report === 'ProfitAndLoss'))
      if (sums.has(t.row_key))
        add({
          month,
          report: 'ProfitAndLoss',
          rowKey: t.row_key,
          accountId: null,
          oursCents: sums.get(t.row_key)!,
          quickBooksCents: t.amount_cents,
        });

    // Balance Sheet: each bank account's balance at the end of the month.
    for (const t of reported.filter(
      (r) => r.report === 'BalanceSheet' && r.row_key === 'account' && r.account_id,
    )) {
      const upTo = live
        .filter(
          (l) => l.account_id === t.account_id && l.txn_date.slice(0, 7) <= month && l.balance_cents !== null,
        )
        .sort((a, b) => a.txn_date.localeCompare(b.txn_date) || a.line_order - b.line_order);
      const last = upTo.at(-1);
      if (!last) {
        skipped.push({
          month,
          accountId: t.account_id!,
          reason: 'no line in our window yet: its balance is carried in',
        });
        continue;
      }
      add({
        month,
        report: 'BalanceSheet',
        rowKey: 'account',
        accountId: t.account_id,
        oursCents: last.balance_cents!,
        quickBooksCents: t.amount_cents,
      });
    }
  }
  return { checks, gaps: checks.filter((c) => c.gapCents !== 0), skipped };
}

const dollars = (cents: number) =>
  `${cents < 0 ? '−' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

/** One High "data check failed" item per month with a gap (S7.5.2), for S13's list. */
export function tieOutItems(result: TieOutResult, companyId: string): ActionItemDescriptor[] {
  const byMonth = new Map<string, TieOutCheck[]>();
  for (const g of result.gaps) (byMonth.get(g.month) ?? byMonth.set(g.month, []).get(g.month)!).push(g);
  return [...byMonth].map(([month, gaps]) =>
    actionItem({
      code: 'data-check-failed',
      companyId,
      source: 'quickbooks',
      title: `Your ${month} numbers don’t match QuickBooks`,
      message: `${gaps.length} total${gaps.length === 1 ? '' : 's'} for ${month} differ from QuickBooks’ own reports (largest gap ${dollars(
        Math.max(...gaps.map((g) => Math.abs(g.gapCents))),
      )}). We’ll look into it; until then, treat ${month} as unconfirmed.`,
      dedupeKey: [companyId, 'quickbooks', 'data-check-failed', month].join(':'),
      details: {
        month,
        gaps: gaps.length,
        largest_gap_cents: Math.max(...gaps.map((g) => Math.abs(g.gapCents))),
      },
    }),
  );
}
