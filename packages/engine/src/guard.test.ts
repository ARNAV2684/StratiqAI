// S5.3.2 · "Nothing feeds a number unless it's listed."
import { describe, expect, it } from 'vitest';
import { assertAllowedInputs, guardRows, UnlistedInputError } from './guard';
import { METRIC_MAP, METRIC_MAP_RULES_VERSION } from './metric-map.generated';

describe('the metric-map guard', () => {
  const line = {
    id: 'stripe:il:1',
    invoice_id: 'stripe:invoice:1',
    amount_net_cents: 90_000,
    amount_cents: 100_000,
    currency: 'usd',
  };

  it('lets a metric read the fields the map lists', () => {
    expect(() =>
      assertAllowedInputs('mrr', 'stripe_invoice_lines', ['amount_net_cents', 'period_start_date']),
    ).not.toThrow();
    const [guarded] = guardRows('mrr', 'stripe_invoice_lines', [line]);
    expect(guarded!.amount_net_cents).toBe(90_000);
    expect(guarded!.currency).toBe('usd');
  });

  it('fails on a field the map does not list', () => {
    // MRR is net of discounts: the amount before discounts is not on its list.
    expect(() => assertAllowedInputs('mrr', 'stripe_invoice_lines', ['amount_cents'])).toThrow(
      UnlistedInputError,
    );
    const [guarded] = guardRows('mrr', 'stripe_invoice_lines', [line]);
    expect(() => guarded!.amount_cents).toThrow(/may not read "stripe_invoice_lines.amount_cents"/);
  });

  it('fails on a table the map does not list for that metric', () => {
    // MRR never reads charges: refunds and failed payments do not change it.
    expect(() => guardRows('mrr', 'stripe_charges', [])).toThrow(UnlistedInputError);
    // Cash never reads Stripe.
    expect(() => assertAllowedInputs('available_cash', 'stripe_payouts', ['amount_cents'])).toThrow(
      /may not read the table/,
    );
  });

  it('fails on a metric that is not in the map', () => {
    expect(() => guardRows('made_up_metric', 'qb_ledger_lines', [])).toThrow(/Unknown metric/);
  });

  it('never changes the rows it wraps', () => {
    const rows = [line];
    const guarded = guardRows('mrr', 'stripe_invoice_lines', rows);
    expect(guarded).toHaveLength(1);
    expect(rows[0]).toBe(line);
    expect(line.amount_cents).toBe(100_000);
  });

  it('only QuickBooks report totals feed the data checks, and nothing else reads them', () => {
    for (const [id, entry] of Object.entries(METRIC_MAP))
      if (id !== 'data_checks') expect(Object.keys(entry.inputs), id).not.toContain('qb_report_totals');
    expect(Object.keys(METRIC_MAP.data_checks!.inputs)).toContain('qb_report_totals');
  });

  it('carries a rules version', () => {
    expect(METRIC_MAP_RULES_VERSION).toMatch(/^\d{4}\.\d{2}\.\d{2}-\d+$/);
  });
});
