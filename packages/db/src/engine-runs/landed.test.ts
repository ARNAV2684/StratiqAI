// S9.6.4 (S9 piece G) · Just landed is your own (Arnav, 2 Dec 2026: the seam "Just landed is your own", and
// "Last 5, past 7 days"). Only the company's own rows, the 5 newest from the 7 days up to the data's date,
// a matched payout once, nothing when nothing landed. Expected rows are written out by hand.
import { describe, expect, it } from 'vitest';
import type { Db } from '../types';
import { landedWindow, pickLanded, readLanded, type DepositRow, type PayoutRow } from './landed';

const payout = (over: Partial<PayoutRow>): PayoutRow => ({
  id: 'stripe:payout:po_1',
  amount_cents: 1250000,
  status: 'paid',
  arrival_date: '2026-11-27',
  is_non_usd: false,
  deleted_at: null,
  ...over,
});
const deposit = (over: Partial<DepositRow>): DepositRow => ({
  txn_id: 'qb:deposit:9',
  txn_type: 'Deposit',
  txn_date: '2026-11-26',
  amount_cents: 480000,
  basis: 'accrual',
  counterparty: 'Juniper Bio',
  is_non_usd: false,
  deleted_at: null,
  ...over,
});
const AS_OF = '2026-11-29';

describe('pickLanded', () => {
  it('the window is the 7 days up to the data’s date', () => {
    expect(landedWindow(AS_OF)).toEqual({ from: '2026-11-23', to: '2026-11-29' });
  });

  it('payouts and deposits in the window, newest first', () => {
    expect(pickLanded([payout({})], [deposit({})], new Map(), AS_OF)).toEqual([
      {
        id: 'stripe:payout:po_1',
        date: '2026-11-27',
        name: 'Stripe payout',
        amount: 1250000,
        direction: 'in',
        source: 'stripe',
      },
      {
        id: 'qb:deposit:9',
        date: '2026-11-26',
        name: 'Juniper Bio',
        amount: 480000,
        direction: 'in',
        source: 'quickbooks',
      },
    ]);
  });

  it('a deposit matched to a payout shows once, as the payout', () => {
    const links = new Map([['qb:deposit:7', 'stripe:payout:po_1']]);
    expect(pickLanded([payout({})], [deposit({ txn_id: 'qb:deposit:7' })], links, AS_OF)).toEqual([
      expect.objectContaining({ id: 'stripe:payout:po_1' }),
    ]);
  });

  it('a deposit whose matched payout arrived before the 7 days still shows', () => {
    // The payout arrived 22 Nov (outside 23–29 Nov); its deposit is dated 26 Nov.
    const links = new Map([['qb:deposit:7', 'stripe:payout:po_1']]);
    const got = pickLanded(
      [payout({ arrival_date: '2026-11-22' })],
      [deposit({ txn_id: 'qb:deposit:7' })],
      links,
      AS_OF,
    );
    expect(got.map((l) => l.id)).toEqual(['qb:deposit:7']);
  });

  it('two payouts on the same day keep their own rows', () => {
    const got = pickLanded(
      [payout({ id: 'p1' }), payout({ id: 'p2', amount_cents: 1 })],
      [],
      new Map(),
      AS_OF,
    );
    expect(got.map((l) => l.id)).toEqual(['p1', 'p2']);
  });

  it('leaves out: outside the 7 days, unpaid, deleted, non-USD, money out, cash basis, a repeated line', () => {
    const got = pickLanded(
      [
        payout({ arrival_date: '2026-11-22' }),
        payout({ status: 'in_transit' }),
        payout({ deleted_at: '2026-11-28T00:00:00Z' }),
        payout({ is_non_usd: true }),
        payout({ arrival_date: null }),
      ],
      [
        deposit({ txn_date: '2026-11-30' }),
        deposit({ amount_cents: -5000, txn_id: 'a' }),
        deposit({ basis: 'cash', txn_id: 'b' }),
        deposit({ txn_type: 'Check', txn_id: 'c' }),
        deposit({ txn_id: 'd' }),
        deposit({ txn_id: 'd' }),
      ],
      new Map(),
      AS_OF,
    );
    expect(got.map((l) => [l.id, l.date, l.amount])).toEqual([['d', '2026-11-26', 480000]]);
  });

  it('at most 5, the newest', () => {
    const many = ['23', '24', '25', '26', '27', '28', '29'].map((d) =>
      payout({ id: `p${d}`, arrival_date: `2026-11-${d}` }),
    );
    expect(pickLanded(many, [], new Map(), AS_OF).map((l) => l.date)).toEqual([
      '2026-11-29',
      '2026-11-28',
      '2026-11-27',
      '2026-11-26',
      '2026-11-25',
    ]);
  });

  it('nothing landed: an empty list (the screen says "Nothing landed this week")', () => {
    expect(pickLanded([], [], new Map(), AS_OF)).toEqual([]);
  });
});

describe('readLanded', () => {
  it('every query names the company asked about', async () => {
    const filters: string[] = [];
    const chain = (rows: unknown[]) => {
      const q: Record<string, unknown> = {};
      for (const k of ['select', 'gte', 'lte', 'in']) q[k] = () => q;
      q.eq = (col: string, v: unknown) => {
        if (col === 'company_id') filters.push(String(v));
        return q;
      };
      q.then = (ok: (v: unknown) => unknown) => ok({ data: rows, error: null });
      return q;
    };
    const db = {
      from: (t: string) =>
        chain(
          t === 'stripe_payouts'
            ? [payout({})]
            : t === 'qb_accounts'
              ? [{ id: 'qb:account:35' }]
              : t === 'qb_ledger_lines'
                ? [{ ...deposit({}), counterparty_id: 'qb:customer:4' }]
                : t === 'counterparties'
                  ? [{ id: 'qb:customer:4', name: 'Juniper Bio' }]
                  : [],
        ),
    } as unknown as Db;
    const got = await readLanded(db, 'c-acme', AS_OF);
    expect(got.map((l) => l.name)).toEqual(['Stripe payout', 'Juniper Bio']);
    expect(filters.length).toBe(5);
    expect(new Set(filters)).toEqual(new Set(['c-acme']));
  });

  it('a run with no data date reads nothing', async () => {
    const db = {
      from: () => {
        throw new Error('no read expected');
      },
    } as unknown as Db;
    expect(await readLanded(db, 'c-acme', '')).toEqual([]);
  });
});
