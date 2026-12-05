// S11.8.7 · "Can I afford two engineers?": Nova tries the hire with the engine's own trial (S10's `trialRun`,
// in memory, nothing saved) on the practice company's saved run, and says the new cash-out month beside
// Base's, labelled Custom. Arnav, 2 Dec 2026: "Nova tries it, nothing saved", "Ask once, founder types it",
// "Next month, said in the answer".
//
// Expected figures: Base is the answer key's (docs/data/answer-key.csv): cash never runs out, and it turns
// cash-flow positive by October 2027 (ADR-0101). A hire at $0 a month changes nothing, so its line is Base's. Any other hire is checked against the engine's trial
// itself, run here on the same saved run: Nova must say exactly what the engine worked out, never its own sum.
import { trialRun } from '@stratiq/db/decisions';
import { describe, expect, it } from 'vitest';
import type { Fact, FactPack } from '../facts/types';
import { ENGINE_COMPANY_ID, ENGINE_NOW, pretendEngineSource } from '../testing/engine-source';
import { createToolset } from '../tools/toolset';
import { engineRunReader } from './engine-reader';
import type { WhatIfTrial } from './what-ifs';

function setup(o: { allowCustom?: boolean; trial?: boolean } = {}) {
  const pretend = pretendEngineSource({});
  const companiesTried: string[] = [];
  const tryWhatIf: WhatIfTrial = (companyId, whatIf) => {
    companiesTried.push(companyId);
    return trialRun(pretend.source, companyId, whatIf);
  };
  const reader = engineRunReader({ source: pretend.source, ...(o.trial === false ? {} : { tryWhatIf }) });
  const toolset = createToolset({
    companyId: ENGINE_COMPANY_ID,
    reader,
    now: () => ENGINE_NOW,
    allowCustom: o.allowCustom !== false,
  });
  return { toolset, source: pretend.source, companiesTried };
}

async function tryHire(
  input: Record<string, unknown>,
  o: Parameters<typeof setup>[0] = {},
): Promise<FactPack> {
  const r = await setup(o).toolset.execute('try_hire', input);
  if (!r.ok) throw new Error(`try_hire failed: ${r.error.message}`);
  return r.pack;
}

const value = (facts: Fact[], metric: string, scenario = 'custom') =>
  facts.find((f) => f.metric === metric && f.scenario === scenario)?.value;
const yyyymm = (month: string | null) => (month === null ? undefined : Number(month.replace('-', '')));

describe('the hire question, tried by the engine (S11.8.7)', () => {
  it('two engineers at $10,000 a month each: exactly the cash-out month the engine works out, beside Base', async () => {
    const { source } = setup();
    const engine = await trialRun(source, ENGINE_COMPANY_ID, {
      hires: [{ people: 2, monthlyCostCents: 1_000_000, startMonth: '2026-12' }],
    });
    if (!engine.ok || !engine.line) throw new Error('the engine could not try the hire');
    const p = await tryHire({ people: 2, monthly_cost_usd: 10_000 });
    expect(value(p.facts, 'hire_trial.projected_runway_month')).toBe(
      yyyymm(engine.line.projectedRunway.month),
    );
    expect(value(p.facts, 'hire_trial.projected_runway_months_from_now')).toBe(
      engine.line.projectedRunway.monthsFromNow ?? undefined,
    );
    // Hiring costs money: Base never runs out (cash-flow positive by October 2027, answer key), the hire does.
    expect(value(p.facts, 'projected_runway_month', 'base')).toBeUndefined();
    expect(value(p.facts, 'cash_flow_positive_month', 'base')).toBe(202710);
    expect(value(p.facts, 'hire_trial.projected_runway_month')).toBeTypeOf('number');
    // What was tried, said back as facts: the founder's own numbers.
    expect(value(p.facts, 'hire_trial.people')).toBe(2);
    expect(value(p.facts, 'hire_trial.monthly_cost')).toBe(1_000_000);
    expect(value(p.facts, 'hire_trial.start_month')).toBe(202612);
  });

  it('a hire at $0 a month changes nothing: Custom is Base, cash-flow positive by October 2027 (answer key)', async () => {
    const p = await tryHire({ people: 1, monthly_cost_usd: 0 });
    expect(value(p.facts, 'hire_trial.projected_runway_month')).toBeUndefined();
    expect(value(p.facts, 'hire_trial.cash_flow_positive_month')).toBe(202710);
    // answer-key.csv: lowest_projected_balance / _month, as-of, base.
    expect(value(p.facts, 'hire_trial.lowest_projected_balance')).toBe(19_037_504);
    expect(value(p.facts, 'hire_trial.lowest_projected_balance_month')).toBe(202709);
  });

  it('with no start month, it uses next month and says so; a given month is used as it is', async () => {
    const assumed = await tryHire({ people: 2, monthly_cost_usd: 10_000 });
    expect(assumed.missing.find((m) => m.kind === 'assumed_start_month')?.message).toBe(
      "You didn't say when they start, so I used next month.",
    );
    const given = await tryHire({ people: 2, monthly_cost_usd: 10_000, start_month: '2027-03' });
    expect(value(given.facts, 'hire_trial.start_month')).toBe(202703);
    expect(given.missing.some((m) => m.kind === 'assumed_start_month')).toBe(false);
  });

  it('every number it says is labelled Custom, and nothing is saved', async () => {
    const p = await tryHire({ people: 2, monthly_cost_usd: 10_000 });
    for (const f of p.facts.filter((x) => x.metric.startsWith('hire_trial.')))
      expect(f.scenario).toBe('custom');
    expect(p.stamp?.runKind).toBe('standard');
  });

  it('is refused unless the question is a what-if (the Custom gate)', async () => {
    const r = await setup({ allowCustom: false }).toolset.execute('try_hire', {
      people: 2,
      monthly_cost_usd: 10_000,
    });
    expect(r.ok ? 'ok' : r.error.code).toBe('custom_not_allowed');
  });

  it('never guesses a cost: people and the monthly cost are both required', async () => {
    const r = await setup().toolset.execute('try_hire', { people: 2 });
    expect(r.ok ? 'ok' : r.error.code).toBe('invalid_input');
  });

  it('without the trial passed in, says "not available yet" instead of a guess', async () => {
    const p = await tryHire({ people: 2, monthly_cost_usd: 10_000 }, { trial: false });
    expect(p.facts.filter((f) => f.metric.startsWith('hire_trial.'))).toEqual([]);
    expect(p.missing.find((m) => m.kind === 'not_available_yet')).toBeDefined();
  });

  it('only ever tries the signed-in company, even when a tool call names another one', async () => {
    const s = setup();
    for (const key of ['company_id', 'companyId', 'org_id', 'account_id']) {
      const r = await s.toolset.execute('try_hire', {
        people: 2,
        monthly_cost_usd: 10_000,
        [key]: 'another-company',
      });
      expect(r.ok ? 'ok' : r.error.code).toBe('company_scope_violation');
    }
    // Refused before anything is tried; the company tried is always the one the toolset was made for.
    expect(s.companiesTried).toEqual([]);
    await s.toolset.execute('try_hire', { people: 2, monthly_cost_usd: 10_000 });
    expect(s.companiesTried).toEqual([ENGINE_COMPANY_ID]);
  });

  it("keeps S10's limits: the trial's own check refuses what it refuses, with no looser check in Nova", async () => {
    // The tool's schema bounds match S10's limits (1 to 50 people, $0 to $100,000 a month each).
    const over = await setup().toolset.execute('try_hire', { people: 51, monthly_cost_usd: 10_000 });
    expect(over.ok ? 'ok' : over.error.code).toBe('invalid_input');
    const dear = await setup().toolset.execute('try_hire', { people: 2, monthly_cost_usd: 100_001 });
    expect(dear.ok ? 'ok' : dear.error.code).toBe('invalid_input');
  });
});
