// S8.5 · Golden test: the engine against the independent answer key (docs/data/answer-key.csv).
//
// The answer key is worked by a separate Python program from the raw Stripe- and QuickBooks-shaped
// files; it shares no code with the engine. Every row the engine produces must match the key's row
// to the cent (or the unit), and the share of the key the engine covers may only grow.
import { describe, expect, it } from 'vitest';
import { computeCore } from './core';
import { coreResultRows } from './result-rows';
import { loadAnswerKey, loadFixtures } from './test/load-fixtures';

const inputs = loadFixtures('practice-company');
const core = computeCore(inputs, { asOf: inputs.company.data_as_of });
const key = loadAnswerKey();
const id = (r: { metric: string; period: string; scenario: string }) =>
  `${r.metric}|${r.period}|${r.scenario}`;

describe('golden: engine core against the answer key (practice company)', () => {
  const ours = new Map(coreResultRows(core).map((r) => [id(r), r]));
  const overlap = key.filter((r) => ours.has(id(r)));

  it('matches every overlapping row exactly', () => {
    const mismatches = overlap
      .map((k) => ({ key: k, ours: ours.get(id(k))! }))
      .filter(({ key: k, ours: o }) => k.value !== o.value || (k.value !== null && k.unit !== o.unit))
      .map(({ key: k, ours: o }) => `${id(k)}: key ${k.value} ${k.unit}, engine ${o.value} ${o.unit}`);
    expect(mismatches).toEqual([]);
  });

  it('covers at least the 1,500 rows the rescued core matched (runway, forecast and scenarios come in S8)', () => {
    expect(overlap.length).toBeGreaterThanOrEqual(1500);
  });

  it('produces no row the answer key does not know', () => {
    const keyIds = new Set(key.map(id));
    const unknown = [...ours.keys()].filter((k) => !keyIds.has(k));
    expect(unknown).toEqual([]);
  });
});
