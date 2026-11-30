/**
 * S9 chunk E · The rows behind a number, as the drawer and the full table show them (S9.3.4).
 *
 * Every kind of cleaned source row reads the same way: its date, who it is about (the vendor or customer, by
 * name), what it is, its amount as saved, and whether it came from QuickBooks or Stripe. Nothing is added up
 * (rule 6). Search, the source filter, the pages and the CSV work on those rows. Arnav, 30 Nov 2026: the CSV is
 * "The rows you're looking at": every row matching the search and filter, all pages.
 */
export interface DrillRow {
  id: string;
  source: 'QuickBooks' | 'Stripe';
  date: string | null;
  who: string;
  what: string;
  /** Cents, as saved; null for a row with no amount of its own (a subscription, an account). */
  amount: number | null;
}

/** One source of a number, as the read API returns it: its ID, its table and its cleaned rows. */
export interface SourceRows {
  id: string;
  table: string | null;
  rows: Record<string, unknown>[];
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const cents = (v: unknown): number | null => (typeof v === 'number' ? v : null);

/** How each table's row reads. A table not listed here shows its ID. */
function readRow(table: string | null, r: Record<string, unknown>, names: ReadonlyMap<string, string>) {
  const name = (id: unknown) => names.get(text(id)) ?? '';
  switch (table) {
    case 'qb_ledger_lines':
      return {
        date: text(r.txn_date) || null,
        who: name(r.counterparty_id),
        what: text(r.memo) || [text(r.txn_type), text(r.doc_number)].filter(Boolean).join(' '),
        amount: cents(r.amount_cents),
      };
    case 'qb_report_totals':
      return {
        date: text(r.month) || null,
        who: 'QuickBooks report',
        what: [text(r.report), text(r.row_key)].filter(Boolean).join(' · '),
        amount: cents(r.amount_cents),
      };
    case 'stripe_invoice_lines':
      return {
        date: text(r.period_start_date) || null,
        who: name(r.customer_id),
        what:
          text(r.line_type) !== 'subscription'
            ? 'Invoice line'
            : text(r.interval) === 'year'
              ? 'Subscription, billed yearly (MRR counts a twelfth)'
              : 'Subscription',
        amount: cents(r.amount_net_cents),
      };
    case 'stripe_invoices':
      return {
        date: text(r.invoice_date) || null,
        who: name(r.customer_id),
        what: `Invoice ${text(r.number)}`.trim(),
        amount: cents(r.total_cents),
      };
    case 'stripe_charges':
      return {
        date: text(r.charge_date) || null,
        who: name(r.customer_id),
        what: 'Payment',
        amount: cents(r.amount_cents),
      };
    case 'stripe_refunds':
      return { date: text(r.refund_date) || null, who: '', what: 'Refund', amount: cents(r.amount_cents) };
    case 'stripe_payouts':
      return {
        date: text(r.arrival_date) || null,
        who: 'Stripe',
        what: 'Payout',
        amount: cents(r.amount_cents),
      };
    case 'stripe_subscriptions':
      return {
        date: text(r.start_date) || null,
        who: name(r.customer_id),
        what: `Subscription (${text(r.status)})`,
        amount: null,
      };
    case 'counterparties':
    case 'stripe_customers':
      return {
        date: null,
        who: text(r.name),
        what: table === 'counterparties' ? 'Vendor or customer' : 'Customer',
        amount: null,
      };
    default:
      return { date: null, who: '', what: text(r.name), amount: null };
  }
}

/** The number's sources as rows to show; a whole transaction shows each of its lines. */
export function displayRows(sources: readonly SourceRows[], names: ReadonlyMap<string, string>): DrillRow[] {
  return sources.flatMap((s) =>
    s.rows.map((r) => ({
      id: text(r.id) || s.id,
      source: (s.table ?? s.id).startsWith('stripe') ? ('Stripe' as const) : ('QuickBooks' as const),
      ...readRow(s.table, r, names),
    })),
  );
}

export interface RowFilter {
  search: string;
  source: 'all' | DrillRow['source'];
}

export function filterRows(rows: readonly DrillRow[], f: RowFilter): DrillRow[] {
  const q = f.search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (f.source === 'all' || r.source === f.source) &&
      (!q || r.who.toLowerCase().includes(q) || r.what.toLowerCase().includes(q)),
  );
}

/** One page of the rows; a page past the end shows the last one. */
export function pageOf(rows: readonly DrillRow[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(Math.max(0, page), pages - 1);
  return { rows: rows.slice(at * size, at * size + size), page: at, pages };
}

/** A cell, quoted when it must be, and never read by a spreadsheet as a formula. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) || safe !== value ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Cents as dollars with two decimals ("1234" → "12.34"), the saved amount written another way. */
function dollars(amount: number | null): string {
  if (amount === null) return '';
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.abs(amount)).padStart(3, '0');
  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

export function toCsv(rows: readonly DrillRow[]): string {
  const lines = [
    'Date,Source,Who,What,Amount (USD),ID',
    // Text cells get the formula guard; the amount is a number and stays one, minus sign included.
    ...rows.map((r) =>
      [cell(r.date ?? ''), cell(r.source), cell(r.who), cell(r.what), dollars(r.amount), cell(r.id)].join(
        ',',
      ),
    ),
  ];
  return `${lines.join('\r\n')}\r\n`;
}
