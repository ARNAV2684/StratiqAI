import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { QbCleanBatch } from './clean';
import { tieOutItems, tieOutQuickBooks } from './tie-out';

const FIXTURES = fileURLToPath(new URL('../../../../fixtures/practice-company/canonical/', import.meta.url));
const read = <T>(name: string): T => JSON.parse(readFileSync(FIXTURES + name, 'utf8')) as T;
const practice = (): QbCleanBatch => ({
  qb_accounts: read('qb_accounts.json'),
  qb_ledger_lines: read('qb_ledger_lines.json'),
  qb_report_totals: read('qb_report_totals.json'),
  counterparties: [],
});

describe("the tie-out against QuickBooks' own reports (S7.5)", () => {
  it('matches exactly on the practice company: every P&L total and bank balance, every month (S7.5.1)', () => {
    const result = tieOutQuickBooks(practice());
    const months = new Set(result.checks.map((c) => c.month));
    expect(months.size).toBeGreaterThanOrEqual(24);
    expect(result.checks.filter((c) => c.report === 'ProfitAndLoss').length).toBe(months.size * 6);
    expect(result.checks.filter((c) => c.report === 'BalanceSheet').length).toBeGreaterThan(0);
    expect(result.gaps).toEqual([]);
  });

  it('a mismatch raises one High "data check failed" item for its month, and changes no number (S7.5.2)', () => {
    const rows = practice();
    const line = rows.qb_ledger_lines.find(
      (l) => l.txn_date.startsWith('2025-09') && l.account_id !== 'qb:account:35',
    );
    expect(line).toBeDefined();
    const before = line!.amount_cents;
    line!.amount_cents += 12_345;
    const result = tieOutQuickBooks(rows);
    expect(result.gaps.length).toBeGreaterThan(0);
    expect(new Set(result.gaps.map((g) => g.month))).toEqual(new Set(['2025-09']));
    const items = tieOutItems(result, 'practice-company');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      code: 'data-check-failed',
      severity: 'High',
      details: { month: '2025-09' },
    });
    expect(line!.amount_cents).toBe(before + 12_345);
  });
});
