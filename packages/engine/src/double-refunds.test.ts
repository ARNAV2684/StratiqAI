// S8.5.2 · Possible double refunds (rules.md section 14): a Stripe refund that a bank payment repeats.
// Arnav, 29 Nov 2026: "Add that check now". Tested through the engine's front door on tiny companies.
import { describe, expect, it } from 'vitest';
import { computeCore } from './index';
import { inputs, ledger, refund } from './test/builders';

const AS_OF = '2026-06-30';
const run = (lines: ReturnType<typeof ledger>['lines'], refunds: ReturnType<typeof refund>[], live = true) =>
  computeCore(
    inputs({
      ledgerLines: lines,
      stripeRefunds: refunds,
      company: { ...inputs().company, is_test_company: !live },
    }),
    {
      asOf: AS_OF,
    },
  );
const pairs = (core: ReturnType<typeof computeCore>) =>
  core.doubleRefunds.map((d) => [d.refund_id, d.txn_id, d.amount_cents, d.days_apart]);

describe('possible double refunds', () => {
  it('flags a bank payment of exactly the refund, up to 10 days before or after it', () => {
    const l = ledger();
    const before = l.post('2026-04-08', { checking: -500, sales: -500 });
    const after = l.post('2026-05-11', { checking: -300, sales: -300 });
    const core = run(l.lines, [refund('re_a', '2026-04-18', 500), refund('re_b', '2026-05-01', 300)]);
    expect(pairs(core)).toEqual([
      ['stripe:refund:re_a', before, 50_000, 10],
      ['stripe:refund:re_b', after, 30_000, 10],
    ]);
  });

  it('never flags 11 days apart, a different amount, or money coming in', () => {
    const l = ledger();
    l.post('2026-04-29', { checking: -500, sales: -500 }); // 11 days after
    l.post('2026-04-18', { checking: -499, sales: -499 }); // not the amount
    l.post('2026-04-19', { checking: 500, sales: 500 }); // money in
    expect(run(l.lines, [refund('re_a', '2026-04-18', 500)]).doubleRefunds).toEqual([]);
  });

  it('pairs each refund with the nearest payment, and a payment with one refund only', () => {
    const l = ledger();
    const far = l.post('2026-04-12', { checking: -500, sales: -500 });
    const near = l.post('2026-04-17', { checking: -500, sales: -500 });
    const core = run(l.lines, [
      refund('re_a', '2026-04-18', 500),
      refund('re_b', '2026-04-19', 500),
      refund('re_c', '2026-04-20', 500),
    ]);
    expect(pairs(core)).toEqual([
      ['stripe:refund:re_a', near, 50_000, 1],
      ['stripe:refund:re_b', far, 50_000, 7],
    ]);
  });

  it('looks only at refunds that went through, in dollars, and that this company counts', () => {
    const l = ledger();
    l.post('2026-04-18', { checking: -500, sales: -500 });
    const ignored = [
      refund('re_failed', '2026-04-18', 500, { status: 'failed' }),
      refund('re_eur', '2026-04-18', 500, { currency: 'eur' }),
      refund('re_gone', '2026-04-18', 500, { deleted_at: '2026-04-20T00:00:00Z' }),
      refund('re_test', '2026-04-18', 500, { livemode: false }),
    ];
    expect(run(l.lines, ignored).doubleRefunds).toEqual([]);
    // A test company counts test-mode records (OQ18).
    expect(pairs(run(l.lines, [ignored[3]!], false))).toHaveLength(1);
  });

  it('a transfer between own bank accounts moves no money out, so it never repeats a refund', () => {
    const l = ledger();
    l.post('2026-04-18', { checking: -500, savings: 500 });
    expect(run(l.lines, [refund('re_a', '2026-04-18', 500)]).doubleRefunds).toEqual([]);
  });

  it('changes no number: cash and burn are the same with or without the refund on record', () => {
    const l = ledger();
    l.post('2026-04-18', { checking: -500, sales: -500 });
    const flagged = run(l.lines, [refund('re_a', '2026-04-18', 500)]);
    const plain = run(l.lines, []);
    expect(flagged.doubleRefunds).toHaveLength(1);
    expect(flagged.cash).toEqual(plain.cash);
    expect(flagged.burns).toEqual(plain.burns);
    expect(flagged.pnl).toEqual(plain.pnl);
  });
});
