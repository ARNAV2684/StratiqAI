// S9.6.5 (S9 piece G) · The statement table matches QuickBooks (Arnav, 2 Dec 2026: the seam "Statement table
// matches QuickBooks"). Spending's profit-and-loss rows, for every month the table shows, against QuickBooks'
// own Profit and Loss report for the practice company: the report's totals as QuickBooks sent them
// (fixtures/practice-company/canonical/qb_report_totals.json), not anything our engine worked out.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { spendingView } from './spending';

interface ReportTotal {
  report: string;
  month: string;
  row_key: string;
  amount_cents: number;
}

const REPORT: ReportTotal[] = JSON.parse(
  readFileSync(
    join(
      __dirname,
      '..',
      '..',
      '..',
      '..',
      '..',
      'fixtures',
      'practice-company',
      'canonical',
      'qb_report_totals.json',
    ),
    'utf8',
  ),
);
const qb = (month: string, key: string) =>
  REPORT.find((r) => r.report === 'ProfitAndLoss' && r.month === month && r.row_key === key)?.amount_cents;

/** The table's rows, by label, against QuickBooks' report lines. */
const LINES: [string, string][] = [
  ['Income', 'total_income'],
  ['Cost of goods sold', 'total_cogs'],
  ['Expenses', 'total_expenses'],
  ['Other income', 'total_other_income'],
  ['Other expenses', 'total_other_expenses'],
  ['Net income', 'net_income'],
];

describe('the statement table matches QuickBooks’ Profit and Loss', () => {
  const v = spendingView(practiceRun, { range: 'all', compare: false });

  it('shows every month QuickBooks reported, in the 24-month range', () => {
    expect(v.months).toHaveLength(24);
    for (const month of v.months) expect(qb(month, 'net_income'), month).not.toBeUndefined();
  });

  it('each line, each month, is QuickBooks’ own figure', () => {
    for (const [label, key] of LINES) {
      const row = v.rows.find((r) => r.label === label)!;
      v.months.forEach((month, i) => {
        expect(row.values[i], `${label} ${month}`).toBe(qb(month, key));
      });
    }
  });

  it('spot check by hand: October 2026', () => {
    const at = (label: string) => v.rows.find((r) => r.label === label)!.values[v.months.indexOf('2026-10')];
    expect(at('Income')).toBe(1960000);
    expect(at('Expenses')).toBe(8934575);
    expect(at('Net income')).toBe(-6962374);
  });
});
