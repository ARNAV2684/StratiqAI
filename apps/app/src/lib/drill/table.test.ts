// S9 chunk E · the full table behind a number (S9.3.4). Arnav's seam, 30 Nov 2026: "Search, filter, pages and
// CSV": search and filter narrow the rows, pages move one at a time, and the CSV holds exactly the filtered rows
// ("The rows you're looking at"). Each kind of source row reads the same way: date, who, what, amount, source.
import { describe, expect, it } from 'vitest';
import { displayRows, filterRows, pageOf, toCsv, type DrillRow } from './table';

const names = new Map([
  ['qb:vendor:207', 'Northgate Contracting'],
  ['stripe:customer:cus_1', 'Juniper Bio'],
]);

describe('each source row reads the same way', () => {
  it('a QuickBooks ledger line: its date, vendor, memo and amount, as saved', () => {
    const [row] = displayRows(
      [
        {
          id: 'qb:line:1:2:1',
          table: 'qb_ledger_lines',
          rows: [
            {
              id: 'qb:line:1:2:1',
              txn_date: '2026-10-07',
              counterparty_id: 'qb:vendor:207',
              memo: 'Office fit-out',
              txn_type: 'Bill',
              amount_cents: 432_400,
            },
          ],
        },
      ],
      names,
    );
    expect(row).toEqual({
      id: 'qb:line:1:2:1',
      source: 'QuickBooks',
      date: '2026-10-07',
      who: 'Northgate Contracting',
      what: 'Office fit-out',
      amount: 432_400,
    });
  });

  it('a Stripe invoice line: the period it covers, the customer, and the amount after discounts', () => {
    const [row] = displayRows(
      [
        {
          id: 'stripe:il:il_1',
          table: 'stripe_invoice_lines',
          rows: [
            {
              id: 'stripe:il:il_1',
              period_start_date: '2026-10-01',
              customer_id: 'stripe:customer:cus_1',
              line_type: 'subscription',
              amount_net_cents: 350_000,
            },
          ],
        },
      ],
      names,
    );
    expect(row).toMatchObject({ source: 'Stripe', date: '2026-10-01', who: 'Juniper Bio', amount: 350_000 });
  });

  it('a yearly invoice line says so: MRR counts a twelfth of it (rules.md §5)', () => {
    const [row] = displayRows(
      [
        {
          id: 'stripe:il:il_2',
          table: 'stripe_invoice_lines',
          rows: [
            {
              id: 'stripe:il:il_2',
              line_type: 'subscription',
              interval: 'year',
              amount_net_cents: 1_440_000,
            },
          ],
        },
      ],
      names,
    );
    expect(row?.what).toBe('Subscription, billed yearly (MRR counts a twelfth)');
    expect(row?.amount).toBe(1_440_000);
  });

  it('a whole transaction shows each of its lines', () => {
    const rows = displayRows(
      [
        {
          id: 'qb:txn:9',
          table: 'qb_ledger_lines',
          rows: [
            { id: 'qb:line:9:1:1', txn_date: '2026-10-02', amount_cents: 100 },
            { id: 'qb:line:9:2:2', txn_date: '2026-10-02', amount_cents: -100 },
          ],
        },
      ],
      names,
    );
    expect(rows.map((r) => r.id)).toEqual(['qb:line:9:1:1', 'qb:line:9:2:2']);
  });
});

const rows: DrillRow[] = [
  {
    id: 'a',
    source: 'QuickBooks',
    date: '2026-10-01',
    who: 'Northgate Contracting',
    what: 'Fit-out',
    amount: 100,
  },
  { id: 'b', source: 'Stripe', date: '2026-10-02', who: 'Juniper Bio', what: 'Subscription', amount: 200 },
  {
    id: 'c',
    source: 'QuickBooks',
    date: '2026-10-03',
    who: 'Adwell Ads',
    what: 'Ads, "October"',
    amount: 300,
  },
];

describe('search, filter, pages and CSV', () => {
  it('search matches who or what, ignoring case', () => {
    expect(filterRows(rows, { search: 'north', source: 'all' }).map((r) => r.id)).toEqual(['a']);
    expect(filterRows(rows, { search: 'SUBSCRIPTION', source: 'all' }).map((r) => r.id)).toEqual(['b']);
  });

  it('the source filter keeps QuickBooks or Stripe rows', () => {
    expect(filterRows(rows, { search: '', source: 'QuickBooks' }).map((r) => r.id)).toEqual(['a', 'c']);
    expect(filterRows(rows, { search: '', source: 'Stripe' }).map((r) => r.id)).toEqual(['b']);
  });

  it('pages move one at a time and say where they are', () => {
    expect(pageOf(rows, 0, 2)).toEqual({ rows: rows.slice(0, 2), page: 0, pages: 2 });
    expect(pageOf(rows, 1, 2)).toEqual({ rows: rows.slice(2), page: 1, pages: 2 });
    expect(pageOf(rows, 5, 2).page).toBe(1);
  });

  it('the CSV holds exactly the rows given, amounts in dollars as saved, text quoted safely', () => {
    const csv = toCsv(filterRows(rows, { search: '', source: 'QuickBooks' }));
    expect(csv.split('\r\n')).toEqual([
      'Date,Source,Who,What,Amount (USD),ID',
      '2026-10-01,QuickBooks,Northgate Contracting,Fit-out,1.00,a',
      '2026-10-03,QuickBooks,Adwell Ads,"Ads, ""October""",3.00,c',
      '',
    ]);
  });

  it('a negative amount (a refund) stays a number in the CSV', () => {
    const csv = toCsv([{ ...rows[0]!, amount: -123_456 }]);
    expect(csv.split('\r\n')[1]).toBe('2026-10-01,QuickBooks,Northgate Contracting,Fit-out,-1234.56,a');
  });

  it('a CSV cell never starts like a formula (spreadsheet safety)', () => {
    const csv = toCsv([{ ...rows[0]!, who: '=HYPERLINK("x")' }]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
