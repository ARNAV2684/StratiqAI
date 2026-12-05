// S11.1.1 · Nova's scenario tools (`get_scenarios`, `get_assumptions`, `get_decisions`) on the engine's
// real read API and S10's read API, over the practice company's saved run. Arnav's seams (2 Dec 2026,
// piece K): "Side by side matches", "What-if stays out", "What-ifs and history".
//
// Expected figures: Base, Best and Worst are literals from docs/data/answer-key.csv; the saved what-if's
// line is S10's hand-worked example (packages/jobs/src/engine/save-what-if.test.ts, "worked out by hand":
// September 2027, the 11th forecast month; lowest −$964,064.97 in October 2028).
import { describe, expect, it } from 'vitest';
import { METRIC_NAMES } from '../facts/catalogue';
import type { Fact, FactPack } from '../facts/types';
import { ENGINE_COMPANY_ID, ENGINE_NOW, pretendEngineSource } from '../testing/engine-source';
import { PRACTICE_VERSION, pretendWhatIfs } from '../testing/what-ifs';
import { createToolset } from '../tools/toolset';
import { engineRunReader } from './engine-reader';
import { NO_SAVED_WHAT_IFS } from './what-ifs';

interface Setup {
  /** The practice company's run carries its saved what-if line. */
  whatIf?: boolean;
  /** The server passes S10's reads in (the chat route does). */
  reads?: boolean;
  /** S10's reads find nothing saved. */
  nothingSaved?: boolean;
  allowCustom?: boolean;
}

function setup(o: Setup = {}) {
  const pretend = pretendEngineSource({ whatIf: o.whatIf === true });
  const whatIfs = pretendWhatIfs(pretend.source, { none: o.nothingSaved === true });
  const reader = engineRunReader({ source: pretend.source, ...(o.reads ? { whatIfs } : {}) });
  const toolset = createToolset({
    companyId: ENGINE_COMPANY_ID,
    reader,
    now: () => ENGINE_NOW,
    allowCustom: o.allowCustom === true,
  });
  return { toolset, whatIfs, companiesAsked: pretend.companiesAsked };
}

async function pack(o: Setup, name: string, input: unknown = {}): Promise<FactPack> {
  const result = await setup(o).toolset.execute(name, input);
  if (!result.ok) throw new Error(`${name} failed: ${result.error.message}`);
  return result.pack;
}

const value = (facts: Fact[], metric: string, scenario: string) =>
  facts.find((f) => f.metric === metric && f.scenario === scenario)?.value;

describe('Side by side matches: Base, Best and Worst from the saved run (S11.1.1, get_scenarios)', () => {
  it.each([{}, { reads: true, whatIf: true }])('with %o', async (o) => {
    const p = await pack(o, 'get_scenarios');
    // answer-key.csv, as-of. Base never runs out (ADR-0101): no month is invented; it turns cash-flow
    // positive in October 2027.
    expect(value(p.facts, 'projected_runway_month', 'base')).toBeUndefined();
    expect(value(p.facts, 'cash_flow_positive_month', 'base')).toBe(202710);
    expect(p.unavailable.map((u) => u.metric)).toContain('projected_runway_month (base)');
    // Worst from its hardest single month (rules.md section 11, since 4 Dec 2026).
    expect(value(p.facts, 'projected_runway_month', 'worst')).toBe(202705);
    expect(value(p.facts, 'projected_runway_months_from_now', 'worst')).toBe(7);
    // Best does not run out either: said, never a number; its lowest balance is given.
    expect(value(p.facts, 'projected_runway_month', 'best')).toBeUndefined();
    expect(p.unavailable.map((u) => u.metric)).toContain('projected_runway_month (best)');
    expect(value(p.facts, 'cash_flow_positive_month', 'best')).toBe(202704);
    expect(value(p.facts, 'lowest_projected_balance', 'best')).toBe(60_257_604);
    expect(value(p.facts, 'lowest_projected_balance_month', 'best')).toBe(202703);
    // Growth: growth_revenue_raw and growth_cost_raw, as-of (Base over the whole history, ADR-0101).
    expect(value(p.facts, 'growth_revenue_raw', 'base')).toBe(184_017);
    expect(value(p.facts, 'growth_cost_raw', 'base')).toBe(41_446);
    expect(value(p.facts, 'growth_revenue_raw', 'best')).toBe(184_017);
    expect(value(p.facts, 'growth_cost_raw', 'worst')).toBe(104_706);
    // No Custom unless the founder asks about it.
    expect(p.facts.some((f) => f.scenario === 'custom')).toBe(false);
    expect(p.missing.some((m) => m.kind === 'not_available_yet')).toBe(false);
  });

  it('says in plain words that Worst and Best hold one month of the last six (rules.md section 11)', async () => {
    // Base grows at its whole-history pace (ADR-0101). Best's revenue month was slower than that, so Best
    // takes Base's rate; every other Worst and Best rate is a single month's change.
    const p = await pack({}, 'get_scenarios');
    expect(p.missing.filter((m) => m.kind === 'full_history_rate').map((m) => m.message)).toEqual([
      expect.stringMatching(
        /^Base assumes your revenue keeps growing at its average pace over your whole history/,
      ),
      expect.stringMatching(
        /^Base assumes your spending keeps growing at its average pace over your whole history/,
      ),
      expect.stringMatching(/^Best assumes your early growth pace continues/),
    ]);
    const notes = p.missing.filter((m) => m.kind === 'single_month_rate').map((m) => m.message);
    expect(notes).toEqual([
      expect.stringMatching(/^Best repeats the spending growth of your best month in the last six/),
      expect.stringMatching(/^Worst repeats the revenue growth of your hardest month in the last six/),
      expect.stringMatching(/^Worst repeats the spending growth of your hardest month in the last six/),
    ]);
  });
});

describe('What-if stays out: a saved what-if never changes an answer about today or Base (S11.2.5, S10.5.1)', () => {
  const calls: [string, Record<string, unknown>][] = [
    ...METRIC_NAMES.flatMap((metric): [string, Record<string, unknown>][] => [
      ['get_metric', { metric }],
      ['get_metric', { metric, include_change: true }],
      ['get_metric', { metric, scenario: 'base' }],
      ['get_series', { metric }],
      ['get_drivers', { metric, include_change: true }],
    ]),
    ['get_scenarios', {}],
  ];

  it('every call gives exactly the same facts with or without the saved what-if', async () => {
    const without = setup({});
    const withIt = setup({ whatIf: true, reads: true });
    for (const [name, input] of calls) {
      const a = await without.toolset.execute(name, input);
      const b = await withIt.toolset.execute(name, input);
      expect({ name, input, result: b }).toEqual({ name, input, result: a });
    }
  });

  it('no Custom number ever comes back as a number of today', async () => {
    const { toolset } = setup({ whatIf: true, reads: true });
    for (const [name, input] of calls) {
      const r = await toolset.execute(name, input);
      if (!r.ok) continue;
      // The what-if's own figures (runs out September 2027, −$964,064.97) are nowhere in them. (Base's
      // lowest balance also falls in September 2027, so the month is checked as a runway.)
      for (const f of r.pack.facts) {
        expect(f.scenario).not.toBe('custom');
        expect(f.value).not.toBe(-96_406_497);
        if (f.metric === 'projected_runway_month') expect(f.value).not.toBe(202709);
      }
    }
  });

  it('Custom numbers are refused unless the founder asked about their what-if', async () => {
    const { toolset } = setup({ whatIf: true, reads: true });
    for (const [name, input] of [
      ['get_scenarios', { include_custom: true }],
      ['get_assumptions', {}],
    ] as const) {
      const r = await toolset.execute(name, input);
      expect(r.ok ? 'ok' : r.error.code).toBe('custom_not_allowed');
    }
  });
});

describe('What-ifs and history: the saved what-if, its versions and the decisions (S11.1.1)', () => {
  const asked = { whatIf: true, reads: true, allowCustom: true };

  it('get_scenarios with include_custom adds the saved what-if line, labelled Custom', async () => {
    const p = await pack(asked, 'get_scenarios', { include_custom: true });
    expect(value(p.facts, 'projected_runway_month', 'custom')).toBe(202709);
    expect(value(p.facts, 'projected_runway_months_from_now', 'custom')).toBe(11);
    expect(value(p.facts, 'lowest_projected_balance', 'custom')).toBe(-96_406_497);
    expect(value(p.facts, 'lowest_projected_balance_month', 'custom')).toBe(202810);
    expect(value(p.facts, 'growth_revenue_raw', 'custom')).toBe(0);
    expect(value(p.facts, 'growth_cost_raw', 'custom')).toBe(0);
    // Base stays beside it, unchanged.
    expect(value(p.facts, 'cash_flow_positive_month', 'base')).toBe(202710);
  });

  it('get_assumptions gives the version in use, its date and the reason as quoted data', async () => {
    const p = await pack(asked, 'get_assumptions');
    const of = (suffix: string) => p.facts.find((f) => f.metric === `whatif.v1.${suffix}`);
    expect(of('version')?.value).toBe(1);
    expect(of('saved_on')?.value).toBe('2026-11-18');
    expect(of('reason')).toMatchObject({ value: PRACTICE_VERSION.reason, quotedData: true });
    expect(of('revenue_growth')).toMatchObject({ value: 0, unit: 'ppm', scenario: 'custom' });
    expect(of('cost_growth')).toMatchObject({ value: 0, unit: 'ppm', scenario: 'custom' });
    // Left out = the standard caps and no hires: said in words, never as a made-up number.
    expect(of('cap_first_year')).toMatchObject({ unit: 'text', value: 'the standard cap' });
    expect(of('hires')).toMatchObject({ unit: 'text', value: 'no hires' });
  });

  it('get_decisions lists the history newest first, in fixed words, with the reason quoted', async () => {
    const p = await pack(asked, 'get_decisions');
    const summaries = p.facts.filter((f) => f.metric.endsWith('.summary')).map((f) => f.value);
    expect(summaries).toEqual([
      'Saved a what-if (version 1), changing revenue growth and expense growth.',
      "Confirmed a bank account as the company's own.",
    ]);
    const dates = p.facts.filter((f) => f.metric.endsWith('.date')).map((f) => f.value);
    expect(dates).toEqual(['2026-11-18', '2026-10-02']);
    expect(p.facts.find((f) => f.metric.endsWith('.reason'))).toMatchObject({
      value: 'What if nothing grows at all',
      quotedData: true,
    });
  });

  it('get_decisions by kind asks S10 for that kind only', async () => {
    const p = await pack(asked, 'get_decisions', { kind: 'bank_account_confirmed' });
    expect(p.facts.filter((f) => f.metric.endsWith('.summary')).map((f) => f.value)).toEqual([
      "Confirmed a bank account as the company's own.",
    ]);
  });

  it('with nothing saved yet, says so and where to try one, instead of a number', async () => {
    for (const [name, input] of [
      ['get_assumptions', {}],
      ['get_scenarios', { include_custom: true }],
    ] as const) {
      const p = await pack({ reads: true, nothingSaved: true, allowCustom: true }, name, input);
      expect(p.facts.some((f) => f.scenario === 'custom')).toBe(false);
      expect(p.missing.find((m) => m.kind === 'no_saved_what_if')?.message).toBe(
        "You haven't saved a what-if yet.",
      );
    }
    const d = await pack({ reads: true, nothingSaved: true }, 'get_decisions');
    expect(d.facts).toEqual([]);
    expect(d.missing.find((m) => m.kind === 'no_decisions')?.message).toBe('No decisions are recorded yet.');
  });

  it('only ever asks about the signed-in company', async () => {
    const s = setup(asked);
    for (const [name, input] of [
      ['get_scenarios', { include_custom: true }],
      ['get_assumptions', {}],
      ['get_decisions', {}],
    ] as const)
      await s.toolset.execute(name, input);
    expect([...s.whatIfs.companiesAsked]).toEqual([ENGINE_COMPANY_ID]);
    expect([...s.companiesAsked]).toEqual([ENGINE_COMPANY_ID]);
  });

  it('on the practice tour (nothing can be saved), Nova says nothing is saved yet, never "not available yet"', async () => {
    const pretend = pretendEngineSource({});
    const reader = engineRunReader({ source: pretend.source, whatIfs: NO_SAVED_WHAT_IFS });
    const toolset = createToolset({
      companyId: ENGINE_COMPANY_ID,
      reader,
      now: () => ENGINE_NOW,
      allowCustom: true,
    });
    for (const [name, input, kind] of [
      ['get_assumptions', {}, 'no_saved_what_if'],
      ['get_scenarios', { include_custom: true }, 'no_saved_what_if'],
      ['get_decisions', {}, 'no_decisions'],
    ] as const) {
      const r = await toolset.execute(name, input);
      if (!r.ok) throw new Error(r.error.message);
      expect(r.pack.missing.map((m) => m.kind)).toContain(kind);
      expect(r.pack.missing.some((m) => m.kind === 'not_available_yet')).toBe(false);
      expect(r.pack.facts.some((f) => f.scenario === 'custom')).toBe(false);
    }
  });

  it('without S10 reads passed in, your what-ifs and decisions are "not available yet"', async () => {
    for (const name of ['get_assumptions', 'get_decisions']) {
      const p = await pack({ whatIf: true, allowCustom: true }, name);
      expect(p.facts).toEqual([]);
      expect(p.missing.find((m) => m.kind === 'not_available_yet')).toBeDefined();
    }
    const s = await pack({ whatIf: true, allowCustom: true }, 'get_scenarios', { include_custom: true });
    expect(s.facts.some((f) => f.scenario === 'custom')).toBe(false);
    expect(s.missing.find((m) => m.kind === 'not_available_yet')).toBeDefined();
  });
});
