/**
 * What Spending shows (S9.3.3), looked up from the saved run (rule 6). Arnav, 30 Nov 2026:
 * - the profit and loss follows the top bar ("The range's months"); Compare adds the previous period's last month
 *   as one column, first and marked;
 * - top vendors: "Top 10 for the range's last month", biggest first, Compare beside, initials never logos
 *   (S9.6.8, "Initials only").
 * A group's total is the run's own figure (`expenses`, `net_income`), never a sum.
 */
import { keyedResults, seriesOf, type SavedRun } from '@stratiq/mock-run';
import type { StatementRow } from '@stratiq/ui/nova';
import { cardKit, type Figure } from '@/lib/home/cards';
import { monthsBetween, type View } from '@/lib/shell/date-range';

export interface VendorRow {
  key: string;
  label: string;
  initials: string;
  figure: Figure;
  /** The previous period's last month, with Compare on; null otherwise. */
  previous: Figure | null;
}

export interface SpendingView {
  /** The table's months, oldest first; with Compare, the previous period's last month comes first. */
  months: string[];
  compareMonth: string | null;
  rows: StatementRow[];
  vendors: VendorRow[];
  /** More payees than the ten listed. */
  moreVendors: boolean;
  /** The range's last month, as saved: what was spent, and where the money for it came from. */
  total: Figure;
  springs: { name: string; cents: number; kind: 'in' | 'bank' | 'spent' }[];
}

/**
 * Where a month's spending came from, for the river (the redesign, step 4): money in and the bank, when the saved
 * figures add up to it (Cash Burn is the Gross Burn, and more went out than came in); otherwise just the spending.
 */
function springsOf(at: (metric: string) => Figure): SpendingView['springs'] {
  const spent = at('gross_burn').value;
  const paid = at('cash_burn').value;
  const moneyIn = at('cash_revenue').value;
  const bank = at('net_cash_burn').value;
  if (spent === null || spent <= 0) return [];
  if (paid === spent && moneyIn !== null && moneyIn > 0 && bank !== null && bank > 0)
    return [
      { name: 'Money in', cents: moneyIn, kind: 'in' },
      { name: 'From the bank', cents: bank, kind: 'bank' },
    ];
  return [{ name: 'Spending', cents: spent, kind: 'spent' }];
}

/** A vendor's initials: the first letter of its first two words (S9.6.8). "Pixel & Pine Design" → "PP". */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

function line(run: SavedRun, metric: string, months: string[]): (number | null)[] {
  const s = new Map(seriesOf(run, metric).map((r) => [r.period, r.value]));
  return months.map((m) => s.get(m) ?? null);
}

function statement(run: SavedRun, months: string[]): StatementRow[] {
  // Each category is its own row under Expenses, filed under its account's ID and shown by its label.
  const categories = [
    ...new Map(
      run.results
        .filter((r) => r.metric.startsWith('expense_by_category:'))
        .map((r) => [r.metric, r.label] as const),
    ),
  ].sort(([, a], [, b]) => (a < b ? -1 : a > b ? 1 : 0));
  const expenseRows: StatementRow[] = categories.map(([metric, name]) => ({
    label: name.replace(':', ': '),
    metric,
    values: line(run, metric, months),
  }));
  const row = (label: string, metric: string, more: Partial<StatementRow> = {}): StatementRow => ({
    label,
    metric,
    values: line(run, metric, months),
    ...more,
  });
  return [
    row('Income', 'income', { total: true }),
    row('Cost of goods sold', 'cogs'),
    row('Expenses', 'expenses', { total: true, children: expenseRows }),
    row('Other income', 'other_income'),
    row('Other expenses', 'other_expenses'),
    row('Net income', 'net_income', { total: true }),
  ];
}

export function spendingView(run: SavedRun, view: View): SpendingView {
  const kit = cardKit(run, view);
  const { range } = kit;
  // The calendar's months, not the data's: a month with nothing saved stays in the table, empty.
  const inRange = monthsBetween(range.from, range.to);
  const compareMonth = view.compare ? range.previous.to : null;
  const months = compareMonth ? [compareMonth, ...inRange] : inRange;

  const paid = keyedResults(run, 'expense_by_vendor', range.to);
  const vendors = paid
    .filter((v) => v.key !== 'none')
    .map((v) => ({ key: v.key, label: v.label, v: v.row.value ?? 0 }))
    .sort(
      (a, b) =>
        (b.v > a.v ? 1 : b.v < a.v ? -1 : 0) || a.label.localeCompare(b.label) || a.key.localeCompare(b.key),
    )
    .slice(0, 10)
    .map(({ key, label }) => ({
      key,
      label,
      initials: initials(label),
      figure: kit.figure(`expense_by_vendor:${key}`, range.to),
      previous: compareMonth ? kit.figure(`expense_by_vendor:${key}`, compareMonth) : null,
    }));

  return {
    months,
    compareMonth,
    rows: statement(run, months),
    vendors,
    moreVendors: paid.length > vendors.length,
    total: kit.at('gross_burn'),
    springs: springsOf(kit.at),
  };
}
