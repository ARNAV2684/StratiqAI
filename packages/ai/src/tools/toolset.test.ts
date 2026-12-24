import { describe, expect, it, vi } from 'vitest';
import {
  FIXTURE_COMPANY_ID,
  FIXTURE_CUSTOM_RUN_ID,
  FIXTURE_NOW,
  FIXTURE_RUN_ID,
  FIXTURE_DRILL_REF,
  OTHER_COMPANY_ID,
  fixtureCompany,
} from '../testing/practice-run';
import type { FixtureOptions } from '../testing/practice-run';
import type { Fact, FactPack } from '../facts/types';
import { InMemoryRunReader } from '../run/reader';
import { TOOL_DEFINITIONS, TOOL_NAMES, isCompanyLikeKey } from './definitions';
import { CompanyScopeError, createToolset } from './toolset';
import type { ToolResult } from './toolset';

function setup(o: FixtureOptions = {}, allowCustom = false) {
  const reader = new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: fixtureCompany(o) });
  const onScopeViolation = vi.fn();
  const tools = createToolset({
    companyId: FIXTURE_COMPANY_ID,
    reader,
    now: () => FIXTURE_NOW,
    allowCustom,
    onScopeViolation,
  });
  return { reader, tools, onScopeViolation };
}

function ok(r: ToolResult): FactPack {
  if (!r.ok) throw new Error(`expected ok, got ${r.error.code}: ${r.error.message}`);
  return r.pack;
}
const byMetric = (facts: Fact[], metric: string) => facts.filter((f) => f.metric === metric);

describe('tool definitions (S11.1.1)', () => {
  it('defines the eleven read-only tools, each with a closed JSON schema', () => {
    expect(TOOL_DEFINITIONS.map((d) => d.name)).toEqual([...TOOL_NAMES]);
    for (const d of TOOL_DEFINITIONS) {
      expect(d.input_schema.type).toBe('object');
      expect(d.input_schema.additionalProperties).toBe(false);
      expect(d.description.length).toBeGreaterThan(40);
    }
  });

  it('no tool has an argument that could name a company', () => {
    for (const d of TOOL_DEFINITIONS)
      for (const key of Object.keys(d.input_schema.properties)) expect(isCompanyLikeKey(key)).toBe(false);
  });
});

describe('run-stamped facts (S11.1.1)', () => {
  it('get_metric returns a stamped fact with id, unit, period, scenario and source', async () => {
    const { tools } = setup();
    const pack = ok(await tools.execute('get_metric', { metric: 'net_cash_burn' }));
    expect(pack.stamp).toEqual({
      runId: FIXTURE_RUN_ID,
      rulesVersion: '2026.11.20-1',
      dataAsOf: '2026-11-19',
      lastSyncedAt: '2026-11-19T02:12:00Z',
      runKind: 'standard',
    });
    expect(pack.facts).toEqual([
      {
        id: 'run_0042:net_cash_burn:actual:2026-10',
        metric: 'net_cash_burn',
        label: 'how much cash went down',
        term: 'Net Cash Burn',
        period: { kind: 'month', month: '2026-10' },
        scenario: 'actual',
        source: { runId: FIXTURE_RUN_ID, from: 'net_cash_burn', rowsRef: 'net_cash_burn:2026-10' },
        unit: 'cents',
        value: 7_277_574, // the practice company's October 2026 Net Cash Burn (answer key)
      },
    ]);
  });

  it('fact ids are stable across calls', async () => {
    const { tools } = setup();
    const a = ok(await tools.execute('get_metric', { metric: 'mrr', month: '2026-08' }));
    const b = ok(await tools.execute('get_metric', { metric: 'mrr', month: '2026-08' }));
    expect(a.facts.map((f) => f.id)).toEqual(['run_0042:mrr:actual:2026-08']);
    expect(b.facts).toEqual(a.facts);
  });

  it('get_metric with include_change returns the saved change, never a computed one', async () => {
    const { tools } = setup();
    const pack = ok(await tools.execute('get_metric', { metric: 'net_cash_burn', include_change: true }));
    expect(byMetric(pack.facts, 'net_cash_burn.change_mom')[0]).toMatchObject({
      unit: 'cents',
      value: -93_472,
    });
    expect(byMetric(pack.facts, 'net_cash_burn.change_mom_pct')[0]).toMatchObject({
      unit: 'bp',
      value: -127,
    });
  });

  it('get_metric without a scenario returns actual and Base only', async () => {
    const { tools } = setup();
    const pack = ok(await tools.execute('get_metric', { metric: 'projected_runway_month' }));
    expect(pack.facts.map((f) => [f.scenario, f.unit, f.value])).toEqual([['base', 'yyyymm', 202710]]);
    // Best lasts past the forecast: the run-out month is withheld with the reason, and the month the
    // forecast turns cash-flow positive is its own fact (ADR-0101).
    const best = ok(
      await tools.execute('get_metric', { metric: 'projected_runway_month', scenario: 'best' }),
    );
    expect(best.facts).toEqual([]);
    expect(best.missing.find((m) => m.kind === 'metric_unavailable')?.message).toBe(
      'Cash lasts 24+ months in the Best scenario if past growth continues, and it turns cash-flow positive by September 2027.',
    );
    const positive = ok(
      await tools.execute('get_metric', { metric: 'cash_flow_positive_month', scenario: 'best' }),
    );
    expect(positive.facts.map((f) => [f.scenario, f.unit, f.value])).toEqual([['best', 'yyyymm', 202709]]);
    const worst = ok(
      await tools.execute('get_metric', { metric: 'projected_runway_months_from_now', scenario: 'worst' }),
    );
    expect(worst.facts.map((f) => [f.unit, f.value])).toEqual([['count', 7]]);
  });

  it('get_series returns one fact per month and marks months 13 to 24 lower confidence', async () => {
    const { tools } = setup();
    const history = ok(await tools.execute('get_series', { metric: 'mrr', from_month: '2026-08' }));
    expect(history.facts.map((f) => f.value)).toEqual([2_080_000, 2_080_000, 2_080_000]);
    const cash = ok(await tools.execute('get_series', { metric: 'forecast_ending_cash', scenario: 'base' }));
    expect(cash.facts).toHaveLength(24);
    expect(cash.facts[11]?.confidence).toBe('normal');
    expect(cash.facts[12]?.confidence).toBe('lower');
    expect(new Set(cash.facts.map((f) => f.id)).size).toBe(24);
  });

  it('get_drivers returns the saved total change and each ranked item, names as quoted data', async () => {
    const { tools } = setup();
    const pack = ok(await tools.execute('get_drivers', { metric: 'gross_burn' }));
    expect(byMetric(pack.facts, 'gross_burn.change_mom')[0]).toMatchObject({ value: -231_888 });
    expect(byMetric(pack.facts, 'gross_burn.driver.1.name')[0]).toMatchObject({
      unit: 'text',
      value: 'Legal & Professional Fees',
      quotedData: true,
    });
    expect(byMetric(pack.facts, 'gross_burn.driver.3.delta')[0]).toMatchObject({
      value: 49_031,
      source: { rowsRef: FIXTURE_DRILL_REF },
    });
  });

  it('get_source_rows pages through the rows behind a number', async () => {
    const { tools } = setup();
    const p1 = ok(await tools.execute('get_source_rows', { rows_ref: FIXTURE_DRILL_REF, page_size: 1 }));
    expect(p1.page).toEqual({ page: 1, pageSize: 1, hasMore: true, totalRows: 2 });
    expect(byMetric(p1.facts, 'row.qb:line:1399:95:1.amount')[0]).toMatchObject({
      value: 270_686,
      source: { rowId: 'qb:line:1399:95:1' },
    });
    const p2 = ok(
      await tools.execute('get_source_rows', { rows_ref: FIXTURE_DRILL_REF, page_size: 1, page: 2 }),
    );
    expect(p2.page?.hasMore).toBe(false);
    expect(byMetric(p2.facts, 'row.qb:line:1407:95:1.counterparty')[0]).toMatchObject({
      value: 'Adwell Ads',
      quotedData: true,
    });
  });

  it('get_scenarios returns Base, Best and Worst side by side, without Custom', async () => {
    const { tools } = setup();
    const pack = ok(await tools.execute('get_scenarios', {}));
    expect(byMetric(pack.facts, 'projected_runway_month').map((f) => [f.scenario, f.value])).toEqual([
      ['base', 202710],
      ['worst', 202705],
    ]);
    // Best lasts past the forecast: no month is invented; the month it turns cash-flow positive and the
    // lowest balance are given instead (ADR-0101).
    expect(pack.unavailable).toEqual([
      {
        metric: 'projected_runway_month (best)',
        reason:
          'Cash lasts 24+ months in this scenario if past growth continues: it turns cash-flow positive (more coming in than going out).',
      },
    ]);
    expect(byMetric(pack.facts, 'cash_flow_positive_month').map((f) => [f.scenario, f.value])).toEqual([
      ['best', 202709],
    ]);
    expect(byMetric(pack.facts, 'lowest_projected_balance_month').map((f) => [f.scenario, f.value])).toEqual([
      ['base', 202810],
      ['best', 202708],
      ['worst', 202810],
    ]);
    expect(byMetric(pack.facts, 'growth_revenue_raw').map((f) => [f.scenario, f.unit, f.value])).toEqual([
      ['base', 'ppm', 46_021],
      ['best', 'ppm', 46_021],
      ['worst', 'ppm', -25_510],
    ]);
    expect(pack.facts.some((f) => f.scenario === 'custom')).toBe(false);
  });

  it('says in plain English that Best and Worst each hold one month of the last six (rules.md section 11)', async () => {
    const pack = ok(await setup().tools.execute('get_scenarios', {}));
    // ADR-0111: Base grows at the average of its last 12 changes, and says so. Best's revenue month was
    // slower than Base here, so Best takes Base's rate and says that too.
    const base = pack.missing.filter((m) => m.kind === 'base_rate');
    expect(base.map((n) => n.message)).toEqual([
      'Base assumes your revenue keeps growing at its average rate from the last 12 months.',
      'Base assumes your spending keeps growing at its average rate from the last 12 months.',
      'Best grows your revenue at the same rate as Base, because no month of the last six was better.',
    ]);
    expect(base[0]?.facts.map((f) => [f.metric, f.scenario, f.value])).toEqual([
      ['growth_revenue_raw', 'base', 46_021],
      ['growth_base_changes', 'actual', 12],
    ]);
    const notes = pack.missing.filter((m) => m.kind === 'single_month_rate');
    expect(notes.map((n) => n.message)).toEqual([
      'Best repeats the spending growth of your best month in the last six complete months, for every month ahead.',
      'Worst repeats the revenue growth of your hardest month in the last six complete months, for every month ahead. It is a bound, not a forecast.',
      'Worst repeats the spending growth of your hardest month in the last six complete months, for every month ahead.',
    ]);
    expect(notes[0]?.facts.map((f) => [f.metric, f.scenario, f.value])).toEqual([
      ['growth_cost_raw', 'best', -94_032],
    ]);
  });

  it('get_decisions, get_sync_status and get_action_items return stamped facts', async () => {
    const { tools } = setup();
    const decisions = ok(await tools.execute('get_decisions', { kind: 'item_dismissed' }));
    expect(byMetric(decisions.facts, 'decision.d-102.summary')[0]).toMatchObject({
      value: 'Dismissed an item in Action required.',
    });
    expect(byMetric(decisions.facts, 'decision.d-102.reason')[0]).toMatchObject({ quotedData: true });
    expect(decisions.facts.some((f) => f.metric.startsWith('decision.d-103'))).toBe(false);
    const sync = ok(await tools.execute('get_sync_status', {}));
    expect(byMetric(sync.facts, 'sync.stripe.last_synced_on')[0]).toMatchObject({
      unit: 'date',
      value: '2026-11-19',
    });
    const items = ok(await tools.execute('get_action_items', { status: 'open' }));
    expect(byMetric(items.facts, 'action.ai-9.count')[0]).toMatchObject({ unit: 'count', value: 2 });
    for (const p of [decisions, sync, items]) expect(p.stamp?.runId).toBe(FIXTURE_RUN_ID);
  });

  it('every pack carries the rule constants as facts', async () => {
    const { tools } = setup();
    const pack = ok(await tools.execute('get_sync_status', {}));
    expect(byMetric(pack.rules, 'rules.forecast_horizon_months')[0]).toMatchObject({
      unit: 'count',
      value: 24,
    });
    expect(byMetric(pack.rules, 'rules.growth_cap_early')[0]).toMatchObject({ unit: 'ppm', value: 200_000 });
  });

  it('rejects bad input with a plain message', async () => {
    const { tools } = setup();
    for (const [name, input] of [
      ['get_metric', {}],
      ['get_metric', { metric: 'made_up' }],
      ['get_metric', { metric: 'mrr', month: 'October' }],
      ['get_source_rows', { rows_ref: 'x', page: 0 }],
      ['get_metric', { metric: 'mrr', extra: 1 }],
      ['get_metric', 'mrr'],
    ] as const) {
      const r = await tools.execute(name, input);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('invalid_input');
    }
    const unknown = await tools.execute('delete_everything', {});
    expect(unknown.ok === false && unknown.error.code).toBe('unknown_tool');
  });
});

describe('company scope (S11.1.2)', () => {
  it.each([
    'company_id',
    'companyId',
    'company',
    'tenant_id',
    'org_id',
    'organization_id',
    'organisation',
    'account_id',
    'workspace',
  ])('rejects the argument "%s" on every tool and reports it', async (key) => {
    const { tools, onScopeViolation } = setup();
    for (const name of TOOL_NAMES) {
      const r = await tools.execute(name, { metric: 'mrr', rows_ref: 'x', [key]: OTHER_COMPANY_ID });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('company_scope_violation');
    }
    expect(onScopeViolation).toHaveBeenCalledTimes(TOOL_NAMES.length);
  });

  it('only ever asks the reader for the bound company', async () => {
    const { tools, reader } = setup({}, true);
    const seen = new Set<string>();
    for (const method of [
      'latestRun',
      'metrics',
      'series',
      'drivers',
      'sourceRows',
      'scenarios',
      'assumptions',
      'decisions',
      'syncStatus',
      'actionItems',
    ] as const) {
      const original = reader[method].bind(reader) as (...a: unknown[]) => unknown;
      vi.spyOn(reader, method).mockImplementation(((...args: unknown[]) => {
        seen.add(String(args[0]));
        return original(...args);
      }) as never);
    }
    for (const name of TOOL_NAMES) {
      const needs = TOOL_DEFINITIONS.find((d) => d.name === name)?.input_schema.required ?? [];
      const input = Object.fromEntries(
        needs.map((k) => [
          k,
          k === 'metric'
            ? 'mrr'
            : k === 'people'
              ? 2
              : k === 'monthly_cost_usd'
                ? 10_000
                : 'cash_burn:2026-10:cloud-hosting',
        ]),
      );
      expect((await tools.execute(name, input)).ok).toBe(true);
    }
    expect([...seen]).toEqual([FIXTURE_COMPANY_ID]);
  });

  it("another company's data is never returned, even when it exists", async () => {
    const reader = new InMemoryRunReader({
      [FIXTURE_COMPANY_ID]: fixtureCompany({ noRun: true }),
      [OTHER_COMPANY_ID]: fixtureCompany(),
    });
    const tools = createToolset({ companyId: FIXTURE_COMPANY_ID, reader, now: () => FIXTURE_NOW });
    const pack = ok(await tools.execute('get_metric', { metric: 'mrr' }));
    expect(pack.facts).toEqual([]);
    expect(pack.stamp).toBeNull();
    expect(pack.missing.map((m) => m.kind)).toEqual(['no_run']);
  });

  it('throws if a faulty reader hands back a row from another company', async () => {
    const { tools, reader } = setup();
    vi.spyOn(reader, 'actionItems').mockResolvedValue([
      {
        id: 'x',
        companyId: OTHER_COMPANY_ID,
        priority: 'high',
        check: 'c',
        message: 'm',
        status: 'open',
        createdAt: '2026-11-01T00:00:00Z',
      },
    ]);
    await expect(tools.execute('get_action_items', {})).rejects.toBeInstanceOf(CompanyScopeError);
    const header = await reader.latestRun(FIXTURE_COMPANY_ID, 'standard');
    vi.spyOn(reader, 'latestRun').mockResolvedValue({ ...header!, companyId: OTHER_COMPANY_ID });
    await expect(tools.execute('get_metric', { metric: 'mrr' })).rejects.toBeInstanceOf(CompanyScopeError);
  });
});

describe('Custom scenario gate (S11.2.5, tool side)', () => {
  it('refuses Custom facts unless the founder asked about Custom', async () => {
    const { tools } = setup();
    for (const [name, input] of [
      ['get_metric', { metric: 'projected_runway_month', scenario: 'custom' }],
      ['get_series', { metric: 'forecast_ending_cash', scenario: 'custom' }],
      ['get_scenarios', { include_custom: true }],
      ['get_assumptions', {}],
    ] as const) {
      const r = await tools.execute(name, input);
      expect(r.ok === false && r.error.code).toBe('custom_not_allowed');
    }
  });

  it('returns Custom facts from the Custom run, labelled custom, when allowed', async () => {
    const { tools } = setup({}, true);
    const pack = ok(
      await tools.execute('get_metric', { metric: 'projected_runway_month', scenario: 'custom' }),
    );
    expect(pack.stamp).toMatchObject({ runId: FIXTURE_CUSTOM_RUN_ID, runKind: 'custom' });
    expect(pack.facts.map((f) => [f.scenario, f.value])).toEqual([['custom', 202803]]);
    const all = ok(await tools.execute('get_scenarios', { include_custom: true }));
    expect(byMetric(all.facts, 'projected_runway_month').map((f) => f.scenario)).toEqual([
      'base',
      'worst',
      'custom',
    ]);
    const assumptions = ok(await tools.execute('get_assumptions', {}));
    expect(byMetric(assumptions.facts, 'whatif.v2.revenue_growth')[0]).toMatchObject({
      unit: 'ppm',
      value: 50_000,
      scenario: 'custom',
    });
  });
});

describe("what's missing (S11.1.3)", () => {
  const kinds = (p: FactPack) => p.missing.map((m) => m.kind);

  it('a healthy company has nothing missing on a history question', async () => {
    const pack = ok(await setup({ cleanFlags: true }).tools.execute('get_metric', { metric: 'mrr' }));
    expect(pack.missing).toEqual([]);
  });

  it('forecast facts always carry the lower-confidence note with its numbers as facts', async () => {
    const pack = ok(
      await setup({ cleanFlags: true }).tools.execute('get_metric', { metric: 'projected_runway_month' }),
    );
    expect(kinds(pack)).toEqual(['lower_confidence_months']);
    expect(pack.missing[0]?.facts.map((f) => f.value)).toEqual([13, 24]);
  });

  it('no cash-flow-positive month is not a gap: the case runs out, and the runway says when', async () => {
    const pack = ok(await setup().tools.execute('get_metric', { metric: 'cash_flow_positive_month' }));
    expect(pack.facts).toEqual([]);
    expect(kinds(pack)).not.toContain('metric_unavailable');
    expect(pack.unavailable.map((u) => u.metric)).toEqual(['cash_flow_positive_month']);
  });

  it('an unconnected source is named, with the fix, and its metrics are withheld', async () => {
    const pack = ok(
      await setup({ stripeNotConnected: true, cleanFlags: true }).tools.execute('get_metric', {
        metric: 'mrr',
      }),
    );
    expect(pack.facts).toEqual([]);
    expect(pack.unavailable).toEqual([
      { metric: 'mrr', reason: 'Stripe is not connected, so this number is not available yet.' },
    ]);
    expect(kinds(pack)).toEqual(['source_not_connected', 'metric_unavailable']);
    expect(pack.missing[0]?.message).toContain('Stripe is not connected');
    expect(pack.missing[0]?.fix).toContain('Connect Stripe');
  });

  it('a stale sync is flagged with the last sync date as a fact', async () => {
    const pack = ok(
      await setup({ staleSync: true, cleanFlags: true }).tools.execute('get_metric', { metric: 'cash_burn' }),
    );
    expect(kinds(pack)).toEqual(['stale_sync']);
    expect(pack.missing[0]?.facts[0]).toMatchObject({ unit: 'date', value: '2026-11-14' });
  });

  it('a sync older than the threshold is stale even when its status says ok', async () => {
    const reader = new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: fixtureCompany({ cleanFlags: true }) });
    const tools = createToolset({
      companyId: FIXTURE_COMPANY_ID,
      reader,
      now: () => new Date('2026-11-21T09:00:00Z'),
    });
    const pack = ok(await tools.execute('get_metric', { metric: 'cash_burn' }));
    expect(kinds(pack)).toEqual(['stale_sync', 'stale_sync']);
  });

  it('short history and non-USD rows are returned with every pack; capped growth only with forecast numbers', async () => {
    const { tools } = setup({ shortHistory: true });
    for (const name of ['get_metric', 'get_sync_status', 'get_action_items'] as const) {
      const pack = ok(await tools.execute(name, name === 'get_metric' ? { metric: 'cash_burn' } : {}));
      expect(kinds(pack)).toEqual(['short_history', 'non_usd_left_out']);
      expect(pack.missing[0]?.facts[0]).toMatchObject({ metric: 'history_months', unit: 'count', value: 4 });
      // The practice company plants three non-USD records: two euro ledger lines and a euro Stripe invoice.
      // The engine saves the two counts apart and the AI never adds them.
      expect(pack.missing[1]?.facts).toEqual([
        expect.objectContaining({ metric: 'non_usd_ledger_lines', unit: 'count', value: 2 }),
        expect.objectContaining({ metric: 'non_usd_stripe_invoices', unit: 'count', value: 1 }),
      ]);
    }
    const forecast = ok(await tools.execute('get_scenarios', {}));
    const capped = forecast.missing.find((m) => m.kind === 'capped_growth' && m.message.includes('Worst'));
    // Worst's spending growth, 10.47% a month (its hardest month), is over the 10% cap for the second year.
    expect(capped?.message).toContain('Worst');
    expect(capped?.facts.map((f) => [f.unit, f.value])).toEqual([
      ['ppm', 104_706],
      ['ppm', 100_000],
    ]);
  });
});
