import { describe, expect, it } from 'vitest';
import type { SavedResult } from '@stratiq/db/engine-runs';
import { answerKeyRows, NO_DETAILS, practiceInput } from './answer-key.testing';
import { runChecks, type CheckInput, type ConnectionState, type Finding } from './index';

/**
 * S13 chunk C · The checks on the practice company. Every expected figure is quoted from the answer key
 * (docs/data/answer-key.csv) or the planted cases in docs/data/practice-company.md (lessons E52, E53).
 * Names and dates in `details` are what chunk D's loader reads from the books; here they are copied from
 * practice-company.md.
 */
const byRule = (findings: Finding[], rule: string) => findings.filter((f) => f.rule === rule);

/** The look-alike pair, planted case 1: two $6,000 checks to Brightline Media, 7 and 16 May 2026. */
const BRIGHTLINE = {
  duplicates: {
    '1310': {
      party: 'Brightline Media',
      direction: 'out' as const,
      earlierTxnId: '1309',
      earlierDate: '2026-05-07',
      laterDate: '2026-05-16',
    },
  },
};

describe('the checks on the practice company (demo 1)', () => {
  const findings = runChecks(
    practiceInput({
      details: {
        ...NO_DETAILS,
        ...BRIGHTLINE,
        nonUsdCurrencies: ['EUR'],
        // Planted case 6: the books open with a $150,000 opening balance on 1 Nov 2024.
        firstSetupEntryDate: '2024-11-01',
      },
    }),
  );

  it('raises one possible duplicate for the planted look-alikes, and none for the pair 12 days apart', () => {
    // answer key: possible_duplicate_pairs 1; possible_duplicate:1310 = 600000 cents.
    const dups = byRule(findings, 'possible_duplicate');
    expect(dups).toHaveLength(1);
    expect(dups[0]).toMatchObject({
      priority: 'medium',
      key: 'possible_duplicate:1309|1310',
      inEmail: true,
      message:
        'Two payments to Brightline Media of $6,000.00, 9 days apart (May 7, 2026 and May 16, 2026). If one is a mistake, your spending is $6,000.00 too high.',
      view: { kind: 'records', metric: 'possible_duplicate:1310', period: 'as-of', scenario: '' },
    });
  });

  it('names the records left out because they are not in US dollars (planted cases 3 and 4)', () => {
    // answer key: non_usd_ledger_lines 2 (the €1,800 bill's lines), non_usd_stripe_invoices 1 (€1,000 workshop).
    const [item] = byRule(findings, 'non_usd_left_out');
    expect(item).toMatchObject({ priority: 'medium', key: 'non_usd_left_out:company' });
    expect(item!.message).toBe(
      '2 lines in QuickBooks and 1 Stripe invoice in EUR are left out of your numbers. StratiqAI works in US dollars only for now.',
    );
  });

  it('notes the opening-balance setup entry as Low, never in the email (planted case 6)', () => {
    // answer key: opening_balance_entries 1.
    const [item] = byRule(findings, 'setup_entry');
    expect(item).toMatchObject({ priority: 'low', inEmail: false });
    expect(item!.message).toContain('opening-balance entry on November 1, 2024');
  });

  it('raises "a few customers" for the month under way: the top three bring in 51.1% (S13.5.3)', () => {
    // answer key, 2026-11: top3_concentration 5116 bp (Juniper Bio and Forge Mobility 350000 each,
    // Granite Fintech 180000, of mrr 1720000), over the 5,000 bp line.
    const [item] = byRule(findings, 'customer_concentration');
    expect(item).toMatchObject({ priority: 'medium', inEmail: true, key: 'customer_concentration:company' });
    expect(item!.message).toBe(
      'Juniper Bio, Forge Mobility and Granite Fintech bring in 51.1% of your MRR. Losing one of them would hit hard.',
    );
  });

  it('gives the practice company no test-mode item: a test company counts those records (planted case 7)', () => {
    expect(byRule(findings, 'test_mode_ignored')).toHaveLength(0);
  });

  it('picks the biggest good news that moved at least 10%', () => {
    // answer key, October 2026 costs falling: Cedar & Pine Legal 350000 cents at 10000 bp (the biggest);
    // Pixel & Pine 112900 at 3562 bp; First Meridian 2700 at 371 bp and Cloudharbor 324 at 22 bp (under 10%).
    const good = byRule(findings, 'good_news');
    expect(good).toHaveLength(1);
    expect(good[0]).toMatchObject({
      priority: 'good_news',
      key: 'good_news:cost_falling:qb:vendor:209:2026-10',
      message: 'Spending with Cedar & Pine Legal fell $3,500.00 in October 2026.',
    });
  });

  describe('growth capped', () => {
    /** The practice company's run with Base's revenue growing 15% a month: over the second year's 10% cap. */
    const cappedRun = (extra: (row: SavedResult) => SavedResult | null) =>
      byRule(
        runChecks({
          ...practiceInput({}),
          rows: answerKeyRows().flatMap((r) => {
            if (r.metric === 'growth_revenue_raw' && r.scenario === 'base') return [{ ...r, value: 150_000 }];
            if (r.scenario === 'base' && r.period === '2027-11') {
              if (r.metric === 'forecast_revenue_capped') return [{ ...r, value: 1 }];
              if (r.metric === 'forecast_revenue_rate_used') return [{ ...r, value: 100_000 }];
            }
            const row = extra(r);
            return row ? [row] : [];
          }),
        }),
        'growth_capped',
      );
    const held = 'The forecast holds it at 10% a month, the most we allow either way, so it stays realistic.';

    it("is silent on the practice company: Base's 4.6% a month is under both caps (ADR-0111)", () => {
      expect(byRule(findings, 'growth_capped')).toEqual([]);
    });

    it('names the 12 months behind the rate', () => {
      const capped = cappedRun((r) => r);
      expect(capped.map((f) => f.key)).toEqual(['growth_capped:revenue']);
      expect(capped[0]!.message).toBe(
        `Your revenue grew 15% a month on average over the last 12 months. ${held}`,
      );
    });

    it('names a shorter history, and says "your history" on a run saved before the rule', () => {
      const short = cappedRun((r) =>
        r.metric === 'growth_base_changes'
          ? { ...r, value: 7 }
          : r.metric === 'history_months'
            ? { ...r, value: 8 }
            : r,
      );
      expect(short[0]!.message).toBe(
        `Your revenue grew 15% a month on average over your 8 months of history. ${held}`,
      );
      const old = cappedRun((r) => (r.metric === 'growth_base_changes' ? null : r));
      expect(old[0]!.message).toBe(`Your revenue grew 15% a month on average over your history. ${held}`);
    });
  });

  it('raises nothing the practice company does not have', () => {
    for (const rule of [
      'connection_broken',
      'data_out_of_date',
      'engine_run_failed',
      'data_check_failed', // answer key: rollforward_breaks, pnl and cash tie-out mismatches all 0
      'out_of_cash_now', // available_cash 73646149
      'possible_double_refund', // possible_double_refund_pairs 0
      'revenue_gap', // October 2026 doesn't warn
      'uncategorised_share', // only January 2026 is over 10%
      'bank_account_to_confirm',
    ])
      expect(byRule(findings, rule), rule).toHaveLength(0);
  });

  it('lists High before Medium before Low before good news', () => {
    const order = findings.map((f) => f.priority);
    const rank = { high: 0, medium: 1, low: 2, good_news: 3 };
    expect([...order].sort((a, b) => rank[a] - rank[b])).toEqual(order);
  });

  it('never changes a number (demo 5): the rows read are the rows left', () => {
    const rows = answerKeyRows();
    const before = JSON.stringify(rows);
    runChecks(practiceInput({ rows }));
    expect(JSON.stringify(rows)).toBe(before);
  });
});

describe('the latest finished month moves on (lesson E54)', () => {
  it('raises the revenue gap for November 2025, naming the annual plan (planted case 8)', () => {
    // answer key, 2025-11: income 2870000, mrr 1550000, revenue_check_gap 1320000, reason "annual plan".
    const [item] = byRule(runChecks(practiceInput({ latestCompleteMonth: '2025-11' })), 'revenue_gap');
    expect(item).toMatchObject({ priority: 'medium', key: 'revenue_gap:2025-11' });
    expect(item!.message).toBe(
      'In November 2025, QuickBooks shows $28,700.00 of revenue and Stripe shows $15,500.00 of MRR: $13,200.00 apart. An annual plan was invoiced that month. QuickBooks books the whole year at once; MRR spreads it over 12 months.',
    );
    expect(item!.fix).toContain('Nothing is wrong');
  });

  it('names one-off charges for August 2025 (planted case 9)', () => {
    // answer key, 2025-08: income 1590000, mrr 1340000, gap 250000, reason "one-off charges".
    const [item] = byRule(runChecks(practiceInput({ latestCompleteMonth: '2025-08' })), 'revenue_gap');
    expect(item!.message).toContain(
      'QuickBooks shows $15,900.00 of revenue and Stripe shows $13,400.00 of MRR: $2,500.00 apart. One-off charges',
    );
  });

  it('closes when the next month finishes: December 2025 raises no revenue gap', () => {
    expect(byRule(runChecks(practiceInput({ latestCompleteMonth: '2025-12' })), 'revenue_gap')).toHaveLength(
      0,
    );
  });

  it('raises the uncategorised share for January 2026 only (planted case 5: 7 of 23 transactions)', () => {
    // answer key: uncategorised_share 2026-01 = 3043 bp, uncategorised_flag 1.
    const jan = byRule(runChecks(practiceInput({ latestCompleteMonth: '2026-01' })), 'uncategorised_share');
    expect(jan).toHaveLength(1);
    expect(jan[0]).toMatchObject({ priority: 'low', inEmail: false, key: 'uncategorised_share:2026-01' });
    expect(jan[0]!.message).toContain('30.4% of the transactions in January 2026 are uncategorised');
    const feb = byRule(runChecks(practiceInput({ latestCompleteMonth: '2026-02' })), 'uncategorised_share');
    expect(feb).toHaveLength(0);
  });
});

const conn = (over: Partial<ConnectionState>): ConnectionState => ({
  source: 'stripe',
  status: 'connected',
  connectedAt: '2026-11-01T00:00:00Z',
  lastGoodSyncAt: '2026-11-19T02:00:00Z',
  lastSyncFailed: false,
  ...over,
});

describe('High: the connections and the run', () => {
  const at = (connections: ConnectionState[], over: Partial<CheckInput> = {}) =>
    runChecks(practiceInput({ connections, ...over }));

  it('a disconnected or refused source is "connection broken", one per source', () => {
    const f = at([conn({ status: 'disconnected' }), conn({ source: 'quickbooks', status: 'error' })]);
    const broken = byRule(f, 'connection_broken');
    expect(broken.map((x) => x.key).sort()).toEqual([
      'connection_broken:quickbooks',
      'connection_broken:stripe',
    ]);
    expect(broken[0]).toMatchObject({ priority: 'high', inEmail: true });
    expect(broken.find((x) => x.key.endsWith('stripe'))!.message).toBe(
      "Stripe isn't connected any more, so your numbers stop updating. They still show what we read on November 19, 2026.",
    );
    // Only one of the two connection rules shows for a source.
    expect(byRule(f, 'data_out_of_date')).toHaveLength(0);
  });

  it('a failed last sync is "data out of date"', () => {
    const [item] = byRule(at([conn({ lastSyncFailed: true })]), 'data_out_of_date');
    expect(item!.message).toBe(
      "We couldn't update your Stripe data since November 19, 2026. Your numbers use what we read then.",
    );
  });

  it('out of date after more than 36 hours without a good sync, not at exactly 36', () => {
    const now = '2026-11-20T14:00:00Z';
    const exactly = conn({ lastGoodSyncAt: '2026-11-19T02:00:00Z' }); // 36 hours before
    const over = conn({ lastGoodSyncAt: '2026-11-19T01:59:59Z' });
    expect(byRule(at([exactly], { now }), 'data_out_of_date')).toHaveLength(0);
    expect(byRule(at([over], { now }), 'data_out_of_date')).toHaveLength(1);
  });

  it('a first load still under way is not out of date until 36 hours after connecting', () => {
    const fresh = conn({ lastGoodSyncAt: null, connectedAt: '2026-11-19T00:00:00Z' });
    expect(byRule(at([fresh]), 'data_out_of_date')).toHaveLength(0);
    expect(byRule(at([fresh], { now: '2026-11-21T00:00:00Z' }), 'data_out_of_date')).toHaveLength(1);
  });

  it('a failed newest run after the last good one is "engine run failed"', () => {
    const f = at([], {
      newestRun: { id: 'run-2', companyId: 'practice', createdAt: '2026-11-20T06:00:00Z', status: 'failed' },
    });
    const [item] = byRule(f, 'engine_run_failed');
    expect(item).toMatchObject({ priority: 'high', key: 'engine_run_failed:company' });
    expect(item!.message).toBe(
      "We couldn't work out today's numbers. You're seeing the numbers from November 19, 2026.",
    );
  });

  it('cash at zero or below is "out of cash now"; a cent above is not', () => {
    const withCash = (value: number) =>
      answerKeyRows().map((r) => (r.metric === 'available_cash' ? { ...r, value } : r));
    const zero = byRule(at([], { rows: withCash(0) }), 'out_of_cash_now');
    expect(zero[0]!.message).toBe("Your bank balance is $0.00 on November 19, 2026: you're out of cash.");
    expect(byRule(at([], { rows: withCash(-1250) }), 'out_of_cash_now')[0]!.message).toContain('−$12.50');
    expect(byRule(at([], { rows: withCash(1) }), 'out_of_cash_now')).toHaveLength(0);
  });

  it('a data check gap raises one item per place, only when the run found one', () => {
    const places = [{ check: 'cash' as const, month: '2026-10', oursCents: 100, theirsCents: 200 }];
    const clean = at([], { details: { ...NO_DETAILS, dataCheckPlaces: places } });
    expect(byRule(clean, 'data_check_failed')).toHaveLength(0); // answer key: cash_tieout_mismatches 0
    const rows = answerKeyRows().map((r) => (r.metric === 'cash_tieout_mismatches' ? { ...r, value: 1 } : r));
    const [item] = byRule(
      at([], { rows, details: { ...NO_DETAILS, dataCheckPlaces: places } }),
      'data_check_failed',
    );
    expect(item).toMatchObject({ key: 'data_check_failed:cash:2026-10' });
    expect(item!.message).toBe(
      "Our cash at the end of October 2026 is $1.00; QuickBooks' balance sheet says $2.00.",
    );
  });
});

/** Rows for the boundary cases the catalogue names (made up to sit on each side of a threshold). */
const extra = (rows: SavedResult[]) => [...answerKeyRows(), ...rows];
const r = (
  metric: string,
  period: string,
  value: number,
  unit: SavedResult['unit'],
  label = '',
  scenario = '',
) => ({ metric, period, scenario, value, unit, label }) satisfies SavedResult;

describe('Medium: the thresholds', () => {
  it('customer concentration fires strictly above 50% of MRR, naming the three largest customers', () => {
    // answer key, mrr_by_customer 2026-11 (the month under way): Juniper Bio (cus_…09) and Forge Mobility
    // (cus_…11) 350000 each, then Atlas Robotics, Delta Commerce and Granite Fintech 180000 each. Ties go
    // by ID, the engine's own rule: Juniper before Forge, Granite (cus_…03) first of the three at 180000.
    // The share itself is a boundary value on each side of the 5,000 bp line.
    const at = (bp: number) =>
      byRule(
        runChecks(practiceInput({ rows: extra([r('top3_concentration', '2026-11', bp, 'bp')]) })),
        'customer_concentration',
      );
    expect(at(5000)).toHaveLength(0);
    const [item] = at(5001);
    expect(item).toMatchObject({ priority: 'medium', key: 'customer_concentration:company' });
    expect(item!.message).toBe(
      'Juniper Bio, Forge Mobility and Granite Fintech bring in 50% of your MRR. Losing one of them would hit hard.',
    );
    expect(at(5080)[0]!.message).toContain('bring in 50.8% of your MRR');
  });

  it('growth capped looks at Base only, and names the raw rate and the cap', () => {
    const rows = extra([
      r('forecast_revenue_capped', '2027-01', 1, 'flag', '', 'base'),
      r('forecast_revenue_rate_used', '2027-01', 200000, 'ppm', '', 'base'),
    ]).map((x) => (x.metric === 'growth_revenue_raw' && x.scenario === 'base' ? { ...x, value: 254000 } : x));
    const [item] = byRule(runChecks(practiceInput({ rows })), 'growth_capped');
    expect(item).toMatchObject({ key: 'growth_capped:revenue', priority: 'medium' });
    expect(item!.message).toBe(
      'Your revenue grew 25.4% a month on average over the last 12 months. The forecast holds it at 20% a month, the most we allow either way, so it stays realistic.',
    );
  });

  it('a bank account to confirm raises one item per account', () => {
    const f = runChecks(practiceInput({ accountsToConfirm: [{ id: 'qb:account:77', name: 'Brex Cash' }] }));
    expect(byRule(f, 'bank_account_to_confirm')[0]).toMatchObject({
      key: 'bank_account_to_confirm:qb:account:77',
      message:
        'Is Brex Cash a bank account? We count only bank accounts as cash, so your answer changes your cash and runway.',
    });
  });

  it('a possible double refund names both dates and the bank account', () => {
    const rows = extra([r('possible_double_refund:re_1', 'as-of', 50000, 'cents')]);
    const details = {
      ...NO_DETAILS,
      doubleRefunds: {
        re_1: { refundDate: '2026-04-22', paymentDate: '2026-04-24', bankAccount: 'Checking' },
      },
    };
    const [item] = byRule(runChecks(practiceInput({ rows, details })), 'possible_double_refund');
    expect(item!.key).toBe('possible_double_refund:re_1');
    expect(item!.message).toContain(
      'Stripe refunded $500.00 on April 22, 2026, and $500.00 also left Checking on April 24, 2026.',
    );
  });
});

describe('Low: test-mode records', () => {
  it('a live company with test-mode records gets the Low item; a test company never does', () => {
    const rows = extra([r('test_mode_records', 'as-of', 3, 'count')]);
    expect(
      byRule(runChecks(practiceInput({ rows, isTestCompany: false })), 'test_mode_ignored')[0]!.message,
    ).toBe('3 Stripe test-mode records are left out of your numbers.');
    expect(byRule(runChecks(practiceInput({ rows, isTestCompany: true })), 'test_mode_ignored')).toHaveLength(
      0,
    );
  });
});

describe('good news', () => {
  it('a plan new this month counts (no month before to measure 10% against)', () => {
    const rows = extra([
      r('good_news_plan_growing:prod_x', '2026-11', 999999, 'cents', 'Scale plan'),
      r('insight_revenue_in_flight', '2026-11', 1, 'flag'),
    ]);
    const [item] = byRule(runChecks(practiceInput({ rows })), 'good_news');
    expect(item!.message).toBe('Scale plan has grown $9,999.99 of MRR so far in November 2026.');
  });

  it('none when nothing moved 10% or more', () => {
    const rows = answerKeyRows().filter(
      (x) => !x.metric.includes(':qb:vendor:209') && !x.metric.includes(':qb:vendor:208'),
    );
    expect(byRule(runChecks(practiceInput({ rows })), 'good_news')).toHaveLength(0);
  });
});
