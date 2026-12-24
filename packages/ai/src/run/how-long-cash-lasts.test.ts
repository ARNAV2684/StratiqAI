// The review of chunk C (24 Dec 2026): what Nova says about a case with no run-out month. Out of cash already is
// not "24+ months"; only Base follows past growth, so only Base says "if past growth continues"; and a reason is
// given only when it is the true one.
import type { ResultRow } from '@stratiq/engine';
import { describe, expect, it } from 'vitest';
import type { FactPack } from '../facts/types';
import { composeStandInAnswer } from '../model/standin';
import { visualsFor } from '../pipeline/visuals';
import { ENGINE_COMPANY_ID, ENGINE_NOW, pretendEngineSource } from '../testing/engine-source';
import { createToolset } from '../tools/toolset';
import { engineRunReader } from './engine-reader';

type Edit = (rows: ResultRow[]) => ResultRow[];

async function pack(edit: Edit, name: string, input: unknown = {}): Promise<FactPack> {
  const reader = engineRunReader({ source: pretendEngineSource({ edit }).source });
  const tools = createToolset({ companyId: ENGINE_COMPANY_ID, reader, now: () => ENGINE_NOW });
  const r = await tools.execute(name, input);
  if (!r.ok) throw new Error(r.error.message);
  return r.pack;
}

const RUNWAY = ['projected_runway_month', 'projected_runway_months_from_now'];
/** The cases named end in `status`, with no run-out month, as the engine saves them. */
const ending =
  (status: string, cases: string[]): Edit =>
  (rows) => {
    const was = rows.find((r) => r.metric.startsWith('projected_runway_status:'))!;
    return [
      ...rows
        .filter((r) => !(r.metric.startsWith('projected_runway_status:') && cases.includes(r.scenario)))
        .map((r) => (RUNWAY.includes(r.metric) && cases.includes(r.scenario) ? { ...r, value: null } : r)),
      ...cases.map((scenario) => ({
        ...was,
        metric: `projected_runway_status:${status}`,
        scenario: scenario as ResultRow['scenario'],
        value: 1,
      })),
    ];
  };
const outNow = ending('out_of_cash_now', ['base', 'best', 'worst']);
const lasting = ending('more_than_24_months', ['base']);
const same: Edit = (rows) => rows;

const said = (question: string, p: FactPack) =>
  composeStandInAnswer(question, { packs: [p], errors: [] } as never);
const outcomes = (p: FactPack) =>
  visualsFor([p]).flatMap((v) =>
    v.visual.kind === 'scenarios' || v.visual.kind === 'compare' ? v.visual.rows.map((r) => r.outcome) : [],
  );

describe('a company already out of cash', () => {
  it('hears that from every scenario, never "24+ months"', async () => {
    const p = await pack(outNow, 'get_scenarios');
    expect(p.unavailable.map((u) => u.reason)).toEqual(Array(3).fill('Cash has already run out.'));
    expect(outcomes(p)).toEqual(Array(3).fill('Out of cash now'));
    const text = said('Compare our scenarios side by side', p);
    expect(text).toContain('Base: cash has already run out');
    expect(text).not.toContain('24+');
  });

  it('hears it when it asks for the runway alone', async () => {
    const p = await pack(outNow, 'get_metric', { metric: 'projected_runway_month', scenario: 'base' });
    expect(new Set(p.unavailable.map((u) => u.reason))).toEqual(new Set(['Cash has already run out.']));
  });
});

describe('"if past growth continues" is Base’s assumption alone', () => {
  it('Best only lasts 24+ months', async () => {
    const p = await pack(same, 'get_scenarios');
    expect(p.unavailable.map((u) => u.reason)).toEqual([
      'Cash lasts 24+ months in this scenario: it turns cash-flow positive (more coming in than going out).',
    ]);
    expect(outcomes(p)[1]).toBe('24+ months: cash-flow positive by September 2027');
    expect(said('Compare our scenarios side by side', p)).toContain(
      'Best: cash lasts 24+ months; it turns cash-flow positive by September 2027',
    );
    const best = await pack(same, 'get_metric', { metric: 'projected_runway_month', scenario: 'best' });
    expect(best.unavailable.map((u) => u.reason)).toEqual([
      'Cash lasts 24+ months in the Best scenario, and it turns cash-flow positive by September 2027.',
    ]);
  });

  it('Base says it', async () => {
    const p = await pack(lasting, 'get_scenarios');
    expect(p.unavailable[0]?.reason).toBe('Cash lasts 24+ months in this scenario if past growth continues.');
    expect(outcomes(p)[0]).toBe('24+ months if past growth continues');
    const base = await pack(lasting, 'get_metric', { metric: 'projected_runway_month', scenario: 'base' });
    expect(base.unavailable.map((u) => u.reason)).toContain(
      'Cash lasts 24+ months in the Base scenario if past growth continues.',
    );
  });
});

describe('a reason is given only when it is the true one', () => {
  it('Best on Base’s rate does not say why: the engine has two different reasons', async () => {
    const p = await pack(same, 'get_scenarios');
    expect(p.missing.map((m) => m.message)).toContain('Best grows your revenue at the same rate as Base.');
  });

  it('no cash-flow-positive month does not mean the cash runs out', async () => {
    const p = await pack(lasting, 'get_metric', { metric: 'cash_flow_positive_month', scenario: 'base' });
    expect(p.unavailable.map((u) => u.reason)).toEqual([
      'No month in the forecast has more coming in than going out.',
    ]);
  });
});
