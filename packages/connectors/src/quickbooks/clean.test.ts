import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { RawRecord } from '../shared/stores';
import type { JsonObject } from '../shared/types';
import {
  cashFlowClassOf,
  cleanQuickBooksRecords,
  findLookAlikes,
  QB_CLEAN_TABLES,
  quickBooksCleaningItems,
  type QbAccountRow,
  type QbLedgerLineRow,
} from './clean';

// The practice company: raw QuickBooks files and the cleaned rows they must become (S5.4, S5.5.3).
const FIXTURES = fileURLToPath(new URL('../../../../fixtures/practice-company/', import.meta.url));
const readJson = (path: string): unknown => JSON.parse(readFileSync(FIXTURES + path, 'utf8'));

let nextId = 1;
const raw = (
  objectType: string,
  sourceId: string,
  payload: unknown,
  file: string,
): RawRecord & { file: string } => ({
  id: String(nextId++),
  companyId: 'practice-company',
  source: 'quickbooks',
  objectType,
  sourceId,
  payload,
  hash: 'h',
  version: 1,
  syncRunId: 'run-1',
  receivedAt: '2026-11-27T00:00:00.000Z',
  sourceTimestamp: 1_795_000_000,
  deleted: false,
  file,
});

/** The raw records as the first load stores them: lists by entity, reports as `report:<Name>` per basis and month. */
function practiceRecords() {
  const out: (RawRecord & { file: string })[] = [];
  for (const file of ['accounts.json', 'customers.json', 'vendors.json']) {
    const response = ((readJson(`quickbooks/${file}`) as JsonObject).QueryResponse ?? {}) as Record<
      string,
      unknown
    >;
    for (const [type, list] of Object.entries(response))
      if (Array.isArray(list))
        for (const o of list as JsonObject[]) out.push(raw(type, String(o.Id), o, `quickbooks/${file}`));
  }
  for (const [folder, name] of [
    ['general-ledger', 'GeneralLedger'],
    ['profit-and-loss', 'ProfitAndLoss'],
    ['balance-sheet', 'BalanceSheet'],
  ] as const)
    for (const f of readdirSync(`${FIXTURES}quickbooks/${folder}`).filter((x) => x.endsWith('.json'))) {
      const month = f.replace('.json', '');
      out.push(
        raw(
          `report:${name}`,
          `Accrual:${month}`,
          readJson(`quickbooks/${folder}/${f}`),
          `quickbooks/${folder}/${f}`,
        ),
      );
    }
  return out;
}

describe('cleanQuickBooksRecords on the practice company (golden)', () => {
  const records = practiceRecords();
  const fileOf = new Map(records.map((r) => [r.id, r.file]));
  const result = cleanQuickBooksRecords(records, {
    companyId: 'practice-company',
    rawRefOf: (r, anchor) => {
      const file = fileOf.get(r.id) ?? '';
      return r.objectType.startsWith('report:') && r.objectType !== 'report:GeneralLedger'
        ? file
        : `${file}#${anchor ?? r.sourceId}`;
    },
  });

  it('reads every report without a row it does not understand', () => {
    expect(result.problems).toEqual([]);
  });

  it.each(QB_CLEAN_TABLES)('%s matches the answer key row for row', (table) => {
    let expected = readJson(`canonical/${table}.json`) as { id: string; source?: string }[];
    if (table === 'counterparties') expected = expected.filter((r) => r.source === 'quickbooks');
    const byId = (rows: { id: string }[]) => [...rows].sort((a, b) => a.id.localeCompare(b.id));
    expect(byId(result.rows[table] as unknown as { id: string }[])).toEqual(byId(expected));
  });

  it('finds the planted look-alike (Brightline Media, 9 days) and not the 12-day one (Cedar & Pine), ADR-0056', () => {
    const pairs = findLookAlikes(result.rows.qb_ledger_lines, result.rows.qb_accounts);
    // docs/data/practice-company.md, planted cases 1 and 2.
    expect(pairs.map((p) => [p.earlier.txn_date, p.later.txn_date, p.days, p.later.amount_cents])).toEqual([
      ['2026-05-07', '2026-05-16', 9, -600000],
    ]);
    const items = quickBooksCleaningItems(result.rows, 'practice-company');
    expect(items.map((i) => i.code)).toEqual(
      expect.arrayContaining([
        'possible-duplicate',
        'uncategorised-spending',
        'opening-balance-entry',
        'non-usd-records',
      ]),
    );
  });
});

describe('the account rules (ADR-0044)', () => {
  it('first match wins', () => {
    expect(cashFlowClassOf('Bank', 'Checking')).toBe('cash');
    expect(cashFlowClassOf('Credit Card', 'CreditCard')).toBe('card');
    expect(cashFlowClassOf('Equity', 'OpeningBalanceEquity')).toBe('setup');
    expect(cashFlowClassOf('Equity', 'OwnersEquity')).toBe('financing');
    expect(cashFlowClassOf('Long Term Liability', 'NotesPayable')).toBe('financing');
    expect(cashFlowClassOf('Other Current Liability', 'LineOfCredit')).toBe('financing');
    expect(cashFlowClassOf('Other Current Liability', 'PayrollTaxPayable')).toBe('operating');
    expect(cashFlowClassOf('Expense', 'InterestPaid')).toBe('financing');
    expect(cashFlowClassOf('Expense', 'RentOrLeaseOfBuildings')).toBe('operating');
  });

  it('equipment and other fixed assets are investing; deposits stay operating (ADR-0102)', () => {
    expect(cashFlowClassOf('Fixed Asset', 'MachineryAndEquipment')).toBe('investing');
    expect(cashFlowClassOf('Fixed Asset', 'Vehicles')).toBe('investing');
    expect(cashFlowClassOf('Other Asset', 'SecurityDeposits')).toBe('operating');
  });

  it('a money account not typed as Bank is a bank account to confirm', () => {
    const r = raw(
      'Account',
      '9',
      { Id: '9', Name: 'Petty cash', AccountType: 'Other Current Asset', AccountSubType: 'CashOnHand' },
      'x',
    );
    const row = cleanQuickBooksRecords([r], { companyId: 'c' }).rows.qb_accounts[0];
    expect(row).toMatchObject({
      is_bank: false,
      bank_needs_confirmation: true,
      cash_flow_class: 'operating',
    });
  });
});

describe('look-alikes need the same payee, amount and account, within 10 days', () => {
  const accounts = [{ id: 'qb:account:35', cash_flow_class: 'cash' } as QbAccountRow];
  const line = (txn: string, date: string, over: Partial<QbLedgerLineRow> = {}) =>
    ({
      id: `qb:line:${txn}`,
      txn_id: `qb:txn:${txn}`,
      txn_date: date,
      account_id: 'qb:account:35',
      counterparty_id: 'qb:vendor:1',
      amount_cents: -120000,
      line_order: Number(txn),
      deleted_at: null,
      ...over,
    }) as QbLedgerLineRow;

  it('pairs each later payment with the nearest earlier one', () => {
    const pairs = findLookAlikes(
      [line('1', '2025-09-01'), line('2', '2025-09-05'), line('3', '2025-09-12')],
      accounts,
    );
    expect(pairs.map((p) => [p.earlier.txn_id, p.later.txn_id, p.days])).toEqual([
      ['qb:txn:1', 'qb:txn:2', 4],
      ['qb:txn:2', 'qb:txn:3', 7],
    ]);
  });

  it('ignores another payee, another amount, 11 days, and non-money accounts', () => {
    expect(findLookAlikes([line('1', '2025-09-01'), line('2', '2025-09-12')], accounts)).toEqual([]);
    expect(
      findLookAlikes([line('1', '2025-09-01'), line('2', '2025-09-03', { amount_cents: -1 })], accounts),
    ).toEqual([]);
    expect(
      findLookAlikes(
        [line('1', '2025-09-01'), line('2', '2025-09-03', { counterparty_id: 'qb:vendor:2' })],
        accounts,
      ),
    ).toEqual([]);
    expect(
      findLookAlikes(
        [line('1', '2025-09-01', { account_id: 'x' }), line('2', '2025-09-03', { account_id: 'x' })],
        accounts,
      ),
    ).toEqual([]);
  });
});
