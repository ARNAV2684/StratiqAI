// S11.1.1–S11.1.3 · Nova's tools on the engine's real read API (`@stratiq/db/engine-runs`), over a
// pretend database holding the practice company's saved run. Every expected figure is a literal from
// docs/data/answer-key.csv.
import { describe, expect, it } from 'vitest';
import type { Fact, FactPack } from '../facts/types';
import {
  ENGINE_COMPANY_ID,
  ENGINE_NOW,
  ENGINE_OTHER_COMPANY_ID,
  ENGINE_RUN,
  pretendEngineSource,
} from '../testing/engine-source';
import { createToolset } from '../tools/toolset';
import { engineRunReader, NOT_AVAILABLE_YET } from './engine-reader';

function tools(options: Parameters<typeof pretendEngineSource>[0] = {}, companyId = ENGINE_COMPANY_ID) {
  const pretend = pretendEngineSource(options);
  const reader = engineRunReader({ source: pretend.source });
  return { toolset: createToolset({ companyId, reader, now: () => ENGINE_NOW }), ...pretend };
}

async function pack(name: string, input: unknown, options?: Parameters<typeof tools>[0]): Promise<FactPack> {
  const result = await tools(options).toolset.execute(name, input);
  if (!result.ok) throw new Error(`${name} failed: ${result.error.message}`);
  return result.pack;
}

const find = (facts: Fact[], metric: string, scenario = 'actual') =>
  facts.find((f) => f.metric === metric && f.scenario === scenario);

describe('get_metric on the saved run (S11.1.1)', () => {
  it('reads cash in the bank on the as-of date, stamped with the run', async () => {
    const p = await pack('get_metric', { metric: 'available_cash' });
    const cash = find(p.facts, 'available_cash');
    expect(cash).toMatchObject({
      value: 73_646_149,
      unit: 'cents',
      period: { kind: 'as_of', date: '2026-11-19' },
    });
    expect(cash?.source.runId).toBe(ENGINE_RUN.id);
    expect(p.stamp).toMatchObject({
      runId: ENGINE_RUN.id,
      dataAsOf: '2026-11-19',
      rulesVersion: '2026.11.29-1',
    });
  });

  it('reads one complete month', async () => {
    const p = await pack('get_metric', { metric: 'net_cash_burn', month: '2026-10' });
    expect(find(p.facts, 'net_cash_burn')).toMatchObject({
      value: 7_277_574,
      period: { kind: 'month', month: '2026-10' },
    });
  });

  it('with no month, gives the latest: MRR for the month to date', async () => {
    const p = await pack('get_metric', { metric: 'mrr' });
    expect(p.facts.filter((f) => f.metric === 'mrr')).toEqual([
      expect.objectContaining({ value: 1_720_000, period: { kind: 'as_of', date: '2026-11-19' } }),
    ]);
  });

  it('reads the projected runway on Worst, beside the current runway', async () => {
    // Answer key (rules 2026.12.05-1): projected_runway_month worst 202705; current_runway_months 979.
    const projected = await pack('get_metric', { metric: 'projected_runway_month', scenario: 'worst' });
    expect(find(projected.facts, 'projected_runway_month', 'worst')).toMatchObject({
      value: 202_705,
      unit: 'yyyymm',
    });
    const current = await pack('get_metric', { metric: 'current_runway_months' });
    expect(find(current.facts, 'current_runway_months')).toMatchObject({ value: 979, unit: 'months_x100' });
  });

  it('says plainly when a scenario turns cash-flow positive, instead of a number (ADR-0101)', async () => {
    // Answer key: cash_flow_positive_month best 202709. Never "never runs out" (23 Dec 2026 review).
    for (const [scenario, month] of [['best', 'September 2027']] as const) {
      const p = await pack('get_metric', { metric: 'projected_runway_month', scenario });
      expect(p.facts).toEqual([]);
      expect(p.unavailable).toContainEqual(
        expect.objectContaining({
          metric: 'projected_runway_month',
          reason: `Cash lasts 24+ months in the Best scenario if past growth continues, and it turns cash-flow positive by ${month}.`,
        }),
      );
      expect(p.missing.map((m) => m.kind)).toContain('metric_unavailable');
    }
  });

  it('reads the Stripe-style MRR and the saved gap by their engine names', async () => {
    const style = await pack('get_metric', { metric: 'stripe_style_mrr' });
    expect(find(style.facts, 'stripe_style_mrr')).toMatchObject({ value: 1_720_000 });
    const gap = await pack('get_metric', { metric: 'stripe_mrr_gap' });
    expect(find(gap.facts, 'stripe_mrr_gap')).toMatchObject({ value: 0 });
  });

  it('marks forecast months 13 to 24 lower confidence', async () => {
    const p = await pack('get_series', { metric: 'forecast_ending_cash', scenario: 'base' });
    expect(p.facts).toHaveLength(24);
    // Answer key: forecast_ending_cash base 2026-11 70988787, 2027-11 -11940925.
    expect(p.facts[0]).toMatchObject({
      value: 70_988_787,
      period: { kind: 'forecast_month', month: '2026-11', index: 1 },
    });
    expect(p.facts[12]).toMatchObject({
      value: -11_940_925,
      period: { kind: 'forecast_month', month: '2027-11', index: 13 },
      confidence: 'lower',
    });
    expect(p.facts[11]?.confidence).not.toBe('lower');
  });

  it('never fills a gap with a guess: a metric the run does not have is said to be missing', async () => {
    const p = await pack('get_metric', { metric: 'net_cash_burn', month: '2031-01' });
    expect(p.facts).toEqual([]);
    expect(p.missing.map((m) => m.kind)).toContain('metric_unavailable');
  });
});

describe('what is missing, with every fact pack (S11.1.3)', () => {
  it('names the records left out because they are not in US dollars, from the saved counts', async () => {
    const p = await pack('get_metric', { metric: 'available_cash' });
    const nonUsd = p.missing.find((m) => m.kind === 'non_usd_left_out');
    expect(nonUsd?.facts.map((f) => [f.metric, (f as { value: number }).value])).toEqual([
      ['non_usd_ledger_lines', 2],
      ['non_usd_stripe_invoices', 1],
    ]);
  });

  it('says growth was capped in the forecast, only alongside forecast numbers of that scenario', async () => {
    // The practice company's Worst spending growth (10.47% a month) is capped in forecast months 13 to 24.
    const worst = await pack('get_metric', { metric: 'lowest_projected_balance', scenario: 'worst' });
    expect(worst.missing.find((m) => m.kind === 'capped_growth')?.message).toMatch(
      /Worst forecast, spending .* second year/,
    );
    const base = await pack('get_metric', { metric: 'projected_runway_month' });
    expect(base.missing.map((m) => m.kind)).not.toContain('capped_growth');
    const history = await pack('get_metric', { metric: 'net_cash_burn', month: '2026-10' });
    expect(history.missing.map((m) => m.kind)).not.toContain('capped_growth');
  });

  it('with no saved run, says so and what would fix it', async () => {
    const p = await pack('get_metric', { metric: 'available_cash' }, { noRun: true });
    expect(p.stamp).toBeNull();
    expect(p.missing).toEqual([
      expect.objectContaining({ kind: 'no_run', fix: expect.stringMatching(/Connect/) }),
    ]);
  });
});

describe('tools whose data arrives later say "not available yet" (S11.1.1)', () => {
  it.each([
    ['get_decisions', {}, 'S10'],
    ['get_action_items', {}, 'S13'],
    ['get_sync_status', {}, 'connections'],
  ])('%s', async (name, input, when) => {
    const p = await pack(name, input);
    expect(p.facts).toEqual([]);
    const note = p.missing.find((m) => m.kind === 'not_available_yet');
    expect(note?.message).toMatch(/not available yet/i);
    expect(NOT_AVAILABLE_YET[name as keyof typeof NOT_AVAILABLE_YET]?.arrives).toContain(when);
  });
});

describe('the records behind a number (S11.1.1, get_source_rows)', () => {
  it('opens the ledger lines behind a month, with names from the books as quoted data', async () => {
    const { toolset } = tools();
    const metric = await toolset.execute('get_metric', { metric: 'gross_burn', month: '2026-10' });
    if (!metric.ok) throw new Error('get_metric failed');
    const burn = find(metric.pack.facts, 'gross_burn');
    expect(burn).toMatchObject({ value: 9_147_209 });
    const ref = burn?.source.rowsRef;
    expect(ref).toBeTruthy();
    const rows = await toolset.execute('get_source_rows', { rows_ref: ref, page_size: 5 });
    if (!rows.ok) throw new Error('get_source_rows failed');
    expect(rows.pack.page).toMatchObject({ page: 1, pageSize: 5, hasMore: true });
    const texts = rows.pack.facts.filter((f) => f.unit === 'text');
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.every((f) => 'quotedData' in f && f.quotedData === true)).toBe(true);
    expect(rows.pack.facts.some((f) => f.metric.endsWith('.amount') && f.unit === 'cents')).toBe(true);
  });

  it('refuses a rows_ref that is not one of its own', async () => {
    const rows = await pack('get_source_rows', { rows_ref: 'not-a-ref' });
    expect(rows.facts).toEqual([]);
  });
});

describe("what is behind a number, from the books' own names (S11.1.1, get_drivers)", () => {
  it('lists subscription revenue by customer this month, with the names a screen shows', async () => {
    const p = await pack('get_drivers', { metric: 'mrr' });
    const names = p.facts.filter((f) => f.unit === 'text').map((f) => f.value);
    expect(names).toContain('Granite Fintech');
    const granite = p.facts.find((f) => f.label.includes('Granite Fintech') && f.unit === 'cents');
    expect(granite).toMatchObject({ value: 180_000 });
    // The parts as they stand: no change was asked for, so none is given and none is said to be missing.
    expect(p.facts.some((f) => f.metric.endsWith('.delta') || f.metric.endsWith('.change_mom'))).toBe(false);
    expect(p.missing.map((m) => m.kind)).not.toContain('not_available_yet');
  });

  it("with include_change, gives the engine's saved movers from the month before (S8.8.4)", async () => {
    const p = await pack('get_drivers', { metric: 'mrr', include_change: true });
    expect(p.facts.find((f) => f.metric === 'mrr.change_mom')).toMatchObject({ value: -360_000 });
    expect(p.facts.find((f) => f.metric === 'mrr.drivers.compared_to')).toMatchObject({ value: '2026-10' });
    expect(p.facts.find((f) => f.metric === 'mrr.driver.1.name')).toMatchObject({ value: 'Cobalt Security' });
    expect(p.facts.find((f) => f.metric === 'mrr.driver.1.delta')).toMatchObject({ value: -180_000 });
    expect(p.facts.find((f) => f.metric === 'mrr.driver.1.prior')).toMatchObject({ value: 180_000 });
  });

  it('with include_change on a metric whose change is not saved, says it is not available yet', async () => {
    const p = await pack('get_metric', { metric: 'net_cash_burn', include_change: true });
    expect(p.facts.some((f) => f.metric.startsWith('net_cash_burn.'))).toBe(false);
    expect(p.missing.map((m) => m.kind)).toContain('not_available_yet');
  });

  it("explains a gap with Stripe's figure from the saved parts of the gap", async () => {
    const p = await pack(
      'get_drivers',
      { metric: 'stripe_mrr_gap' },
      {
        extraRows: [
          {
            metric: 'stripe_mrr_gap_discount:stripe:subscription:sub_X',
            period: 'as-of',
            scenario: '',
            value: 12_000,
            unit: 'cents',
            sources: [],
            label: 'Keystone Ops',
          },
        ],
      },
    );
    const part = p.facts.find((f) => f.unit === 'cents' && f.label.includes('Keystone Ops'));
    expect(part).toMatchObject({ value: 12_000 });
    expect(part?.label).toMatch(/discount/);
  });
});

describe('every read is scoped to the signed-in company (S11.1.2)', () => {
  it('only ever asks the database about the signed-in company', async () => {
    const t = tools();
    for (const [name, input] of [
      ['get_metric', { metric: 'available_cash' }],
      ['get_series', { metric: 'mrr' }],
      ['get_drivers', { metric: 'mrr' }],
    ] as const)
      await t.toolset.execute(name, input);
    expect([...t.companiesAsked]).toEqual([ENGINE_COMPANY_ID]);
  });

  it("another company's toolset finds nothing of this company's", async () => {
    const t = tools({}, ENGINE_OTHER_COMPANY_ID);
    const result = await t.toolset.execute('get_metric', { metric: 'available_cash' });
    expect(result.ok && result.pack.facts).toEqual([]);
  });

  it('rejects a tool input that tries to name a company', async () => {
    const result = await tools().toolset.execute('get_metric', {
      metric: 'mrr',
      company_id: ENGINE_OTHER_COMPANY_ID,
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'company_scope_violation' } });
  });
});
