// S12.5.1 · Answers that connect a past decision with what happened: `get_decisions` adds a saved what-if's call
// and the bank's cash since, as facts from saved runs; the stand-in says it in one fixed line; the real number
// checker passes it. Without an outcome the tool's output is byte-identical; the read happens only inside
// `get_decisions`, at most 20, and a failed read gives no outcome facts, never a failed tool.
import { describe, expect, it, vi } from 'vitest';
import type { FactPack } from '../facts/types';
import { askCfo, type AskDeps, type PipelineEvent } from '../pipeline/ask';
import { InMemoryRunReader, type CompanyData, type RunReader } from '../run/reader';
import { harness } from '../testing/harness';
import {
  FIXTURE_COMPANY_ID,
  FIXTURE_NOW,
  FIXTURE_RUN_ID,
  OTHER_COMPANY_ID,
  fixtureCompany,
} from '../testing/practice-run';
import { CompanyScopeError, createToolset, type ToolResult } from '../tools/toolset';
import { TOO_EARLY, type SavedOutcome } from './outcome';

const SAVED = 'd-103'; // the fixture's saved what-if ("Two enterprise deals are closing in December")

const outcome = (over: Partial<SavedOutcome> = {}): SavedOutcome & { companyId: string } => ({
  companyId: FIXTURE_COMPANY_ID,
  decisionEventId: SAVED,
  occurredAt: '2026-11-12T16:20:00Z',
  reason: 'Two enterprise deals are closing in December',
  saveRunId: 'run-at-save',
  laterRun: { id: FIXTURE_RUN_ID, asOf: '2026-11-19' },
  checks: [{ month: '2026-10', predictedCents: 41_250_000_00, actualCents: 40_100_000_00, close: true }],
  ...over,
});

const company = (outcomes?: (SavedOutcome & { companyId: string })[]): CompanyData => ({
  ...fixtureCompany(),
  ...(outcomes ? { outcomes } : {}),
});

function tools(reader: RunReader) {
  return createToolset({ companyId: FIXTURE_COMPANY_ID, reader, now: () => FIXTURE_NOW });
}

function ok(r: ToolResult): FactPack {
  if (!r.ok) throw new Error(`expected ok, got ${r.error.code}`);
  return r.pack;
}

/** The in-memory reader without its outcomes read: a reader that was never handed one. */
function withoutOutcomes(data: CompanyData): RunReader {
  const inner = new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: data });
  const reader: RunReader = {
    latestRun: (c, k) => inner.latestRun(c, k),
    metrics: (c, r, q) => inner.metrics(c, r, q),
    series: (c, r, q) => inner.series(c, r, q),
    drivers: (c, r, q) => inner.drivers(c, r, q),
    sourceRows: (c, r, q) => inner.sourceRows(c, r, q),
    scenarios: (c, r) => inner.scenarios(c, r),
    assumptions: (c, q) => inner.assumptions(c, q),
    decisions: (c, q) => inner.decisions(c, q),
    syncStatus: (c) => inner.syncStatus(c),
    actionItems: (c, q) => inner.actionItems(c, q),
  };
  return reader;
}

describe('get_decisions with outcomes (S12.5.1)', () => {
  it('adds a saved what-if’s call and the bank’s cash since, each stamped with the run it was saved in', async () => {
    const reader = new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: company([outcome()]) });
    const pack = ok(await tools(reader).execute('get_decisions', {}));
    const of = (s: string) => pack.facts.find((f) => f.metric === `decision.${SAVED}.outcome.${s}`);
    expect(of('month')).toMatchObject({ value: '2026-10' });
    expect(of('predicted_cash')).toMatchObject({
      value: 41_250_000_00,
      scenario: 'custom',
      source: { runId: 'run-at-save' },
    });
    expect(of('actual_cash')).toMatchObject({ value: 40_100_000_00, source: { runId: FIXTURE_RUN_ID } });
    expect(of('verdict')).toMatchObject({ value: "close to Nova's call" });
    // Only the saved what-if gets one; the other entries are as before.
    expect(
      pack.facts.filter((f) => f.metric.includes('.outcome.')).map((f) => f.metric.split('.')[1]),
    ).toEqual([SAVED, SAVED, SAVED, SAVED]);
  });

  it('says it is too early when no month has closed since the save', async () => {
    const reader = new InMemoryRunReader({
      [FIXTURE_COMPANY_ID]: company([outcome({ laterRun: null, checks: [] })]),
    });
    const pack = ok(await tools(reader).execute('get_decisions', {}));
    expect(pack.facts.find((f) => f.metric === `decision.${SAVED}.outcome.too_early`)?.value).toBe(TOO_EARLY);
  });

  it('is byte-identical without an outcome: none saved, no read handed in, or a failed read', async () => {
    const none = ok(
      await tools(new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: company() })).execute('get_decisions', {}),
    );
    const absent = ok(await tools(withoutOutcomes(company())).execute('get_decisions', {}));
    const failing = new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: company([outcome()]) });
    failing.decisionOutcomes = async () => {
      throw new Error('decisionOutcomes failed (57014): the read failed');
    };
    const failed = ok(await tools(failing).execute('get_decisions', {}));
    expect(JSON.stringify(absent)).toBe(JSON.stringify(none));
    expect(JSON.stringify(failed)).toBe(JSON.stringify(none));
    expect(none.facts.some((f) => f.metric.includes('.outcome.'))).toBe(false);
  });

  it('reads outcomes only inside get_decisions, at most 20, and only when a what-if was saved', async () => {
    const reader = new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: company([outcome()]) });
    const spy = vi.spyOn(reader, 'decisionOutcomes');
    const t = tools(reader);
    await t.execute('get_metric', { metric: 'net_cash_burn' });
    await t.execute('get_decisions', { kind: 'item_dismissed' });
    expect(spy).not.toHaveBeenCalled();
    await t.execute('get_decisions', { limit: 50 });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(FIXTURE_COMPANY_ID, { limit: 20 });
  });

  it('an outcome of another company stops the tool (never caught)', async () => {
    const reader = new InMemoryRunReader({
      [FIXTURE_COMPANY_ID]: company([{ ...outcome(), companyId: OTHER_COMPANY_ID }]),
    });
    await expect(tools(reader).execute('get_decisions', {})).rejects.toBeInstanceOf(CompanyScopeError);
  });
});

async function collect(question: string, d: AskDeps) {
  const events: PipelineEvent[] = [];
  const run = askCfo({ question }, d);
  for (;;) {
    const next = await run.next();
    if (next.done) return { events, answer: next.value };
    events.push(next.value);
  }
}

describe('the answer, on the stand-in and the real number checker (S12.5.1)', () => {
  it('connects the saved decision with what happened, every figure a saved fact', async () => {
    const d = harness({});
    d.reader.decisionOutcomes = async (c, q) =>
      (c === FIXTURE_COMPANY_ID ? [outcome()] : []).slice(0, q.limit);
    const { answer } = await collect('How did our last decision turn out?', d);
    expect(answer.kind).toBe('answer');
    expect(answer.text).toContain(
      "Nova said that with it you'd have $41,250,000 at the end of October 2026; the bank held $40,100,000, close to Nova's call.",
    );
    expect(d.checkerLog.entries).toEqual([]);
  });

  it('"Why did we decide…", "how did it turn out" and "last time we…" read the decisions history', async () => {
    for (const question of [
      'Why did we decide to hire engineers?',
      'How did that what-if turn out?',
      'What happened last time we hired?',
    ]) {
      const d = harness({});
      const spy = vi.spyOn(d.reader, 'decisions');
      await collect(question, d);
      expect(spy, question).toHaveBeenCalled();
    }
  });

  it('without an outcome the same question is answered exactly as before', async () => {
    const before = await collect('What did we decide?', harness({}));
    const d = harness({});
    d.reader.decisionOutcomes = async () => [];
    const again = await collect('What did we decide?', d);
    expect(again.events).toEqual(before.events);
    expect(again.answer.text).toBe(before.answer.text);
  });
});
