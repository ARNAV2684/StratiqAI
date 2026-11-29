import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { linkPayoutsToDeposits, type BankLineForLink, type PayoutForLink } from './payout-links';

const FIXTURES = fileURLToPath(new URL('../../../../fixtures/practice-company/canonical/', import.meta.url));
const read = <T>(table: string): T[] => JSON.parse(readFileSync(`${FIXTURES}${table}.json`, 'utf8')) as T[];

interface Row {
  [key: string]: unknown;
}

/** The practice company's cleaned rows, as the database adapter hands them over. */
function practice() {
  const banks = new Set(
    read<Row>('qb_accounts')
      .filter((a) => a.is_bank)
      .map((a) => a.id as string),
  );
  const payouts: PayoutForLink[] = read<Row>('stripe_payouts').map((p) => ({
    id: p.id as string,
    amountCents: p.amount_cents as number,
    arrivalDate: p.arrival_date as string | null,
    currency: p.currency as string,
    status: p.status as string,
    deleted: p.deleted_at !== null,
  }));
  const bankLines: BankLineForLink[] = read<Row>('qb_ledger_lines')
    .filter((l) => banks.has(l.account_id as string))
    .map((l) => ({
      txnId: l.txn_id as string,
      txnDate: l.txn_date as string,
      amountCents: l.amount_cents as number,
      currency: l.currency as string,
      memo: (l.memo as string | null) ?? null,
      deleted: l.deleted_at !== null,
    }));
  return { payouts, bankLines };
}

const payout = (id: string, amount: number, arrival: string, over: Partial<PayoutForLink> = {}) => ({
  id: `stripe:payout:${id}`,
  amountCents: amount,
  arrivalDate: arrival,
  currency: 'usd',
  status: 'paid',
  deleted: false,
  ...over,
});
const deposit = (txn: string, amount: number, date: string, memo: string | null = null): BankLineForLink => ({
  txnId: `qb:txn:${txn}`,
  txnDate: date,
  amountCents: amount,
  currency: 'usd',
  memo,
  deleted: false,
});

describe('Stripe payouts matched to QuickBooks bank deposits (S7.4.5)', () => {
  it('matches the practice company’s answer key exactly: all 26 payouts, 100%', () => {
    const { payouts, bankLines } = practice();
    // Without the memos: real books rarely name Stripe's payout, so amount, bank and date must decide.
    const result = linkPayoutsToDeposits(
      payouts,
      bankLines.map((l) => ({ ...l, memo: null })),
    );
    const expected = read<Row>('record_links').map(({ id, kind, stripe_payout_id, qb_txn_id }) => ({
      id,
      kind,
      stripe_payout_id,
      qb_txn_id,
    }));
    const byId = (a: { id: unknown }, b: { id: unknown }) => String(a.id).localeCompare(String(b.id));
    expect([...result.links].sort(byId)).toEqual([...expected].sort(byId));
    expect(result).toMatchObject({ matchable: 26, unmatched: [] });
  });

  it('a deposit a few days late (a weekend, a slow bank) still matches; one a week late does not', () => {
    const result = linkPayoutsToDeposits(
      [payout('po_1', 5000, '2026-10-30'), payout('po_2', 7000, '2026-10-30')],
      [deposit('0', 100, '2026-10-01'), deposit('1', 5000, '2026-11-02'), deposit('2', 7000, '2026-11-07')],
    );
    expect(result.links.map((l) => [l.stripe_payout_id, l.qb_txn_id])).toEqual([
      ['stripe:payout:po_1', 'qb:txn:1'],
    ]);
    expect(result.unmatched).toEqual([{ payoutId: 'stripe:payout:po_2', reason: 'no-deposit' }]);
  });

  it('two equally close deposits for the same amount are left unmatched, not guessed; the memo decides', () => {
    const lines = [deposit('1', 5000, '2026-11-02'), deposit('2', 5000, '2026-11-02')];
    expect(linkPayoutsToDeposits([payout('po_1', 5000, '2026-11-02')], lines).unmatched).toEqual([
      { payoutId: 'stripe:payout:po_1', reason: 'two-equally-close' },
    ]);
    const named = [lines[0]!, { ...lines[1]!, memo: 'Stripe transfer po_1' }];
    expect(linkPayoutsToDeposits([payout('po_1', 5000, '2026-11-02')], named).links[0]?.qb_txn_id).toBe(
      'qb:txn:2',
    );
  });

  it('each deposit is used once: two payouts of the same amount take the closest deposits in turn', () => {
    const result = linkPayoutsToDeposits(
      [payout('po_1', 5000, '2026-11-02'), payout('po_2', 5000, '2026-11-09')],
      [deposit('1', 5000, '2026-11-02'), deposit('2', 5000, '2026-11-09')],
    );
    expect(result.links.map((l) => l.qb_txn_id)).toEqual(['qb:txn:1', 'qb:txn:2']);
  });

  it('not counted in the rate: unpaid, non-USD, deleted, or outside the ledger we hold', () => {
    const result = linkPayoutsToDeposits(
      [
        payout('po_1', 5000, '2026-11-02', { status: 'in_transit' }),
        payout('po_2', 5000, '2026-11-02', { currency: 'eur' }),
        payout('po_3', 5000, '2026-11-02', { deleted: true }),
        payout('po_4', 5000, '2024-01-02'),
        payout('po_5', 5000, '2026-11-02'),
      ],
      [deposit('1', 5000, '2026-11-02'), deposit('2', 100, '2026-11-30')],
    );
    expect(result).toMatchObject({ matchable: 1, unmatched: [] });
    expect(result.links.map((l) => l.stripe_payout_id)).toEqual(['stripe:payout:po_5']);
  });

  it('no bank lines (QuickBooks not read yet): nothing to match', () => {
    expect(linkPayoutsToDeposits([payout('po_1', 5000, '2026-11-02')], [])).toEqual({
      links: [],
      matchable: 0,
      unmatched: [],
    });
  });
});
