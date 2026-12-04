import { describe, expect, it } from 'vitest';
import type { FactPack } from '../facts/types';
import type { RunHeader } from '../run/types';
import {
  TOO_EARLY,
  VERDICT,
  decisionOutcomeFacts,
  outcomeSentence,
  verdictOf,
  type SavedOutcome,
} from './outcome';

const run = {
  companyId: 'co-1',
  runId: 'run-latest',
  kind: 'standard',
  rulesVersion: 'r1',
  createdAt: '2026-11-01T06:00:00Z',
  dataAsOf: '2026-10-31',
  lastSyncedAt: null,
  rules: {},
  flags: {},
  unavailable: [],
} as unknown as RunHeader;

const outcome = (over: Partial<SavedOutcome> = {}): SavedOutcome => ({
  decisionEventId: 'd1',
  occurredAt: '2026-05-03T10:00:00Z',
  reason: 'Hire two engineers to ship v2',
  saveRunId: 'run-save',
  laterRun: { id: 'run-latest', asOf: '2026-10-31' },
  checks: [
    { month: '2026-05', predictedCents: 100_000_00, actualCents: 80_000_00, close: false },
    { month: '2026-06', predictedCents: 63_000_00, actualCents: 70_000_00, close: true },
  ],
  ...over,
});

const pack = (facts: ReturnType<typeof decisionOutcomeFacts>): FactPack => ({
  tool: 'get_decisions',
  companyScope: 'bound',
  stamp: null,
  facts,
  rules: [],
  unavailable: [],
  missing: [],
});

describe('a decision’s outcome as facts (S12.5.1)', () => {
  it('gives the newest closed month, each number stamped with the run it was saved in', () => {
    const facts = decisionOutcomeFacts(run, 'decision.d1', outcome());
    const by = (s: string) => facts.find((f) => f.metric === `decision.d1.outcome.${s}`);
    expect(by('month')).toMatchObject({ unit: 'date', value: '2026-06' });
    expect(by('predicted_cash')).toMatchObject({
      unit: 'cents',
      value: 63_000_00,
      scenario: 'custom',
      source: { runId: 'run-save' },
      period: { kind: 'month', month: '2026-06' },
    });
    expect(by('actual_cash')).toMatchObject({
      unit: 'cents',
      value: 70_000_00,
      scenario: 'actual',
      source: { runId: 'run-latest' },
    });
    expect(by('verdict')).toMatchObject({ unit: 'text', value: VERDICT.close });
    expect(facts).toHaveLength(4);
  });

  it('says it is too early when no month has closed, or no later run exists', () => {
    for (const o of [outcome({ checks: [] }), outcome({ laterRun: null, checks: [] })]) {
      const facts = decisionOutcomeFacts(run, 'decision.d1', o);
      expect(facts).toHaveLength(1);
      expect(facts[0]).toMatchObject({ metric: 'decision.d1.outcome.too_early', value: TOO_EARLY });
      expect(facts.some((f) => f.unit === 'cents')).toBe(false);
    }
  });

  it('gives nothing without an outcome', () => {
    expect(decisionOutcomeFacts(run, 'decision.d1', undefined)).toEqual([]);
  });

  it('words the verdict without a number', () => {
    expect(verdictOf({ month: '2026-05', predictedCents: 10, actualCents: 8, close: false })).toBe(
      VERDICT.below,
    );
    expect(verdictOf({ month: '2026-05', predictedCents: 8, actualCents: 10, close: false })).toBe(
      VERDICT.above,
    );
    expect(verdictOf({ month: '2026-05', predictedCents: 8, actualCents: 10, close: true })).toBe(
      VERDICT.close,
    );
    for (const v of Object.values(VERDICT)) expect(v).not.toMatch(/\d/);
    expect(TOO_EARLY).not.toMatch(/\d/);
  });

  it('writes the stand-in’s sentence from the facts only', () => {
    const p = pack(decisionOutcomeFacts(run, 'decision.d1', outcome()));
    expect(outcomeSentence(p, 'decision.d1')).toBe(
      "Nova said that with it you'd have $63,000 at the end of June 2026; the bank held $70,000, close to Nova's call.",
    );
    expect(
      outcomeSentence(pack(decisionOutcomeFacts(run, 'decision.d1', outcome({ checks: [] }))), 'decision.d1'),
    ).toBe(TOO_EARLY);
    expect(outcomeSentence(p, 'decision.other')).toBeNull();
  });
});
