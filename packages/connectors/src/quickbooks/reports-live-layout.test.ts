import { describe, expect, it } from 'vitest';
import { checkLedgerArithmetic, parseGeneralLedger } from './reports';

/**
 * Intuit's live General Ledger layout (seen on the sandbox, 29 Nov 2026), on made-up numbers:
 * - a parent account with postings of its own keeps them in a child section with no header, beside its
 *   sub-accounts, with its own "Total for …";
 * - some sub-account headers carry no account ID;
 * - an "Inventory Adjust" can be quantity-only: a dated line with an empty amount.
 * The practice files never had this layout, so the parser once skipped these rows.
 */
const COLUMNS = {
  Column: [
    'tx_date',
    'txn_type',
    'doc_num',
    'name',
    'memo',
    'split_acc',
    'subt_nat_amount',
    'rbal_nat_amount',
  ].map((key) => ({ ColTitle: key, ColType: 'String', MetaData: [{ Name: 'ColKey', Value: key }] })),
};
const cell = (value: string, id?: string) => (id ? { value, id } : { value });
const line = (date: string, txn: string, amount: string, balance: string, type = 'Bill') => ({
  type: 'Data',
  ColData: [cell(date), cell(type, txn), cell(''), cell(''), cell(''), cell(''), cell(amount), cell(balance)],
});
const header = (name: string, id?: string) => ({ ColData: [cell(name, id), ...Array(7).fill(cell(''))] });
const total = (label: string, amount: string) => ({
  ColData: [cell(label), ...Array(5).fill(cell('')), cell(amount), cell('')],
});

const report = {
  Header: {
    ReportName: 'GeneralLedger',
    ReportBasis: 'Accrual',
    StartPeriod: '2026-11-01',
    EndPeriod: '2026-11-30',
    Currency: 'USD',
  },
  Columns: COLUMNS,
  Rows: {
    Row: [
      {
        type: 'Section',
        Header: header('Landscaping Services', '45'),
        Rows: {
          Row: [
            // The parent's own lines, in a section with no header.
            {
              type: 'Section',
              Rows: {
                Row: [
                  line('2026-11-02', '101', '100.00', '100.00'),
                  line('2026-11-03', '102', '50.00', '150.00'),
                ],
              },
              Summary: total('Total for Landscaping Services', '150.00'),
            },
            // A sub-account whose header carries no ID.
            {
              type: 'Section',
              Header: header('Job Materials'),
              Rows: { Row: [line('2026-11-04', '103', '25.00', '25.00')] },
              Summary: total('Total for Job Materials', '25.00'),
            },
          ],
        },
        Summary: total('Total for Landscaping Services with sub-accounts', '175.00'),
      },
      {
        type: 'Section',
        Header: header('Inventory Asset', '81'),
        Rows: {
          Row: [
            {
              type: 'Data',
              ColData: [cell('Beginning Balance'), ...Array(6).fill(cell('')), cell('300.00')],
            },
            line('2026-11-05', '104', '', '300.00', 'Inventory Adjust'),
          ],
        },
        Summary: total('Total for Inventory Asset', ''),
      },
    ],
  },
};

describe("Intuit's live General Ledger layout", () => {
  const ids: Record<string, string> = { 'Landscaping Services:Job Materials': '46' };
  const parsed = parseGeneralLedger(report, { accountIdByName: (n) => ids[n] ?? null });

  it("reads a parent's own lines from the section with no header, and its own total", () => {
    const parent = parsed.accounts.find((a) => a.accountId === '45');
    expect(parent?.lines.map((l) => [l.txnId, l.amountCents])).toEqual([
      ['101', 10000],
      ['102', 5000],
    ]);
    expect(parent?.totalCents).toBe(15000); // not the 175.00 "with sub-accounts"
  });

  it('finds a sub-account without an ID by its full name', () => {
    const sub = parsed.accounts.find((a) => a.accountId === '46');
    expect(sub).toMatchObject({ accountName: 'Job Materials', parents: ['Landscaping Services'] });
    expect(sub?.lines.map((l) => l.amountCents)).toEqual([2500]);
  });

  it('counts a quantity-only inventory line apart, and skips nothing', () => {
    expect(parsed.quantityOnlyRows).toBe(1);
    expect(parsed.skippedRows).toBe(0);
    expect(parsed.accounts.find((a) => a.accountId === '81')?.beginningBalanceCents).toBe(30000);
    expect(checkLedgerArithmetic(parsed)).toEqual([]);
  });

  it('without the account list, a sub-account with no ID is still not silently read as lines of its parent', () => {
    const bare = parseGeneralLedger(report);
    expect(bare.accounts.find((a) => a.accountId === '45')?.lines).toHaveLength(2);
    expect(bare.accounts.some((a) => a.accountName === 'Job Materials')).toBe(false);
  });
});

describe('QuickBooks\' "Not Specified" section (postings with no account)', () => {
  const byName = (n: string) => (n === 'Landscaping Services:Job Materials' ? '46' : null);
  const withNoAccount = (amount: string) => ({
    ...report,
    Rows: {
      Row: [
        ...report.Rows.Row,
        {
          type: 'Section',
          Header: header('Not Specified'),
          Rows: { Row: [line('2026-11-17', '105', amount, amount, 'Payment')] },
          Summary: total('Total for Not Specified', amount),
        },
      ],
    },
  });

  it('a $0 line (QuickBooks linking credits to charges) moves no money: counted apart, nothing skipped', () => {
    const parsed = parseGeneralLedger(withNoAccount('.00'), { accountIdByName: byName });
    expect(parsed.noAccountZeroRows).toBe(1);
    expect(parsed.skippedRows).toBe(0);
    expect(parsed.accounts.some((a) => a.accountName === 'Not Specified')).toBe(false);
  });

  it('a line with money and no account is not understood, so it is noticed', () => {
    const parsed = parseGeneralLedger(withNoAccount('12.00'), { accountIdByName: byName });
    expect(parsed.noAccountZeroRows).toBe(0);
    expect(parsed.skippedRows).toBe(1);
  });
});
