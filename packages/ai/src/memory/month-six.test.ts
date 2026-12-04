// S12.5.2 · "Month 1 vs month 6": the same questions asked of one company twice, on the free stand-in, through the
// whole answer pipeline and the real number checker (S12 chunk E; the eval chosen under Arnav's 4 Dec 2026 rule:
// "a CI unit test with a written report in docs/ai/memory-model.md").
//
// - Month 1: the company's latest saved run, no memories, nothing decided yet.
// - Month 6: the same run, plus what Nova has kept since (a plan, background, an assumption, a decision memory), the
//   decisions history, and one saved what-if whose call can now be set against what happened. That outcome is made
//   by the store's own pairing (`outcomesFrom` in `@stratiq/db/memories`) from saved numbers in the practice
//   company's answer key: the engine's Base replay as of July 2026 called October's cash at $747,467.73
//   (`track_record_projected_cash`, 2026-07); the bank held $793,402.59 (`cash_month_end`, 2026-10).
//   A forgotten memory and another company's memory sit in the store on purpose and must never show.
//
// The bar: every answer passes the number checker first time, and every month-6 answer is more specific than its
// month-1 twin: more grounded items (the facts whose numbers it says, plus the memories it quotes), none of month
// 1's facts lost. The report is printed; its numbers go into docs/ai/memory-model.md as the test printed them.
import { outcomesFrom, type OutcomeSources } from '@stratiq/db/memories';
import { describe, expect, it } from 'vitest';
import { extractNumbers } from '../checker/extract';
import { askCfo, type AskDeps, type PipelineEvent } from '../pipeline/ask';
import type { Answer } from '../pipeline/answer';
import { InMemoryRunReader, type CompanyData } from '../run/reader';
import type { DecisionEvent } from '../run/types';
import { harness } from '../testing/harness';
import {
  FIXTURE_COMPANY_ID,
  FIXTURE_NOW,
  FIXTURE_RUN_ID,
  OTHER_COMPANY_ID,
  fixtureCompany,
} from '../testing/practice-run';
import { memoryContext, memoryNumberSources } from './context';
import { recallMemories, recalledRefs, type RecallMemory } from './recall';

export const QUESTIONS = [
  'How long is my runway?',
  'How much cash do we have?',
  'What is our net burn?',
  'When does our cash run out in the worst case?',
  'What did we decide?',
  'How did our last decision turn out?',
  'What decisions did we make?',
  'Why did we decide to hire engineers?',
] as const;

/** A what-if saved at the end of July 2026, the run made then, and the bank's cash since (all saved numbers). */
const SAVED_WHAT_IF: DecisionEvent = {
  id: 'd-090',
  companyId: FIXTURE_COMPANY_ID,
  kind: 'assumptions_saved',
  occurredAt: '2026-07-31T17:00:00Z',
  reason: 'Two engineers start in August to ship v2',
  changes: ['hires'],
  answer: null,
  assumptionSetId: 'a-v1',
};
const SAVE_RUN = 'run_0039';
const OUTCOME_SOURCES: OutcomeSources = {
  predictions: async (companyId) =>
    companyId === FIXTURE_COMPANY_ID
      ? [
          {
            decisionEventId: SAVED_WHAT_IF.id,
            occurredAt: SAVED_WHAT_IF.occurredAt,
            assumptionSetId: 'a-v1',
            engineRunId: SAVE_RUN,
            reason: SAVED_WHAT_IF.reason!,
            prediction: {
              asOf: '2026-07-31',
              custom: {
                runwayStatus: 'runs_out',
                runwayMonth: null,
                runwayMonthsFromNow: null,
                lowestBalanceCents: null,
                lowestBalanceMonth: null,
              },
              base: null,
            },
          },
        ]
      : [],
  customSeries: async (_companyId, runId) => ({
    months:
      runId === SAVE_RUN ? [{ metric: 'forecast_ending_cash', period: '2026-10', value: 74_746_773 }] : [],
  }),
  engine: {
    latestRun: async (companyId) => ({
      id: FIXTURE_RUN_ID,
      companyId,
      createdAt: '2026-11-19T06:00:00Z',
      trigger: 'sync',
      status: 'succeeded',
      asOf: '2026-11-19',
      dataVersion: 'd',
      rulesVersion: 'r',
      assumptionsVersion: 'a',
      inputHash: null,
      resultCount: 1,
    }),
    results: async () =>
      (
        [
          ['2026-08', 93_875_211],
          ['2026-09', 86_506_450],
          ['2026-10', 79_340_259],
        ] as const
      ).map(([period, value]) => ({
        metric: 'cash_month_end',
        period,
        scenario: 'actual',
        value,
        unit: 'cents' as const,
        label: '',
      })),
  },
};

const memory = (id: string, over: Partial<RecallMemory> & { body: string | null }): RecallMemory => ({
  id,
  kind: 'context',
  status: 'confirmed',
  topic: null,
  stated: null,
  source: { kind: 'chat' },
  validTo: null,
  replacedById: null,
  createdAt: '2026-08-10T10:00:00Z',
  confirmedAt: '2026-08-10T10:00:00Z',
  editedAt: null,
  ...over,
});

const NOTEBOOK: RecallMemory[] = [
  memory('20000000-0000-4000-8000-000000000001', {
    kind: 'plan',
    body: 'Raise a seed round in March 2027 to extend our runway',
    topic: 'seed round',
  }),
  memory('20000000-0000-4000-8000-000000000002', {
    body: 'We sell annual plans to universities, so cash comes in each September',
  }),
  memory('20000000-0000-4000-8000-000000000003', {
    kind: 'assumption',
    body: 'Our net burn rises once the two engineers start',
  }),
  memory('20000000-0000-4000-8000-000000000004', {
    kind: 'decision',
    body: SAVED_WHAT_IF.reason!,
    topic: 'Changed hires',
    source: { kind: 'decision' },
    createdAt: SAVED_WHAT_IF.occurredAt,
    confirmedAt: SAVED_WHAT_IF.occurredAt,
  }),
  // Forgotten: no words, never recalled.
  memory('20000000-0000-4000-8000-000000000005', { status: 'forgotten', body: null }),
];
const OTHER_COMPANY_NOTEBOOK = [
  memory('30000000-0000-4000-8000-000000000001', { body: 'Zebra Labs plans to sell the company in May' }),
];

async function collect(question: string, d: AskDeps): Promise<Answer> {
  const run = askCfo({ question }, d);
  for (;;) {
    const next = await run.next();
    if (next.done) return next.value;
    void (next.value as PipelineEvent);
  }
}

function monthOne(): AskDeps & { checkerLog: { entries: unknown[] } } {
  const company: CompanyData = { ...fixtureCompany(), decisions: [], assumptions: [] };
  return { ...harness({}), reader: new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: company }) };
}

async function monthSix(question: string): Promise<AskDeps & { checkerLog: { entries: unknown[] } }> {
  const fixture = fixtureCompany();
  const { outcomes } = { outcomes: await outcomesFrom(OUTCOME_SOURCES, FIXTURE_COMPANY_ID) };
  const company: CompanyData = {
    ...fixture,
    decisions: [...fixture.decisions, SAVED_WHAT_IF],
    outcomes: outcomes.map((o) => ({ ...o, companyId: FIXTURE_COMPANY_ID })),
  };
  const stores: Record<string, RecallMemory[]> = {
    [FIXTURE_COMPANY_ID]: NOTEBOOK,
    [OTHER_COMPANY_ID]: OTHER_COMPANY_NOTEBOOK,
  };
  const recall = await recallMemories(
    question,
    { companyId: FIXTURE_COMPANY_ID, reads: { list: async ({ companyId }) => stores[companyId] ?? [] } },
    FIXTURE_NOW,
  );
  const context = memoryContext(recall);
  return {
    ...harness({}),
    reader: new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: company }),
    ...(context ? { context, memories: memoryNumberSources(recall), recalled: recalledRefs(recall) } : {}),
  };
}

/** Grounded items: the facts whose numbers the answer says, plus the kept memories it quotes. */
function grounded(answer: Answer): { facts: string[]; memories: string[] } {
  const quoted = NOTEBOOK.filter((m) => m.body && answer.text.includes(m.body)).map((m) => m.id);
  return { facts: [...new Set(answer.sources.factIds)], memories: quoted };
}

describe('"Month 1 vs month 6" (S12.5.2)', () => {
  it('every month-6 answer is more specific, passes the checker first time, and never shows what it must not', async () => {
    const rows: string[] = [];
    let better = 0;
    for (const question of QUESTIONS) {
      const one = monthOne();
      const a1 = await collect(question, one);
      const six = await monthSix(question);
      const a6 = await collect(question, six);

      // Every shown answer passed the number checker; here, first time (no blocked draft logged).
      expect(one.checkerLog.entries, `month 1: ${question}`).toEqual([]);
      expect(six.checkerLog.entries, `month 6: ${question}`).toEqual([]);
      // Never another company's memory, never a forgotten one.
      expect(a6.text).not.toContain('Zebra Labs');
      expect(a6.recalled?.map((r) => r.memoryId) ?? []).not.toContain('20000000-0000-4000-8000-000000000005');

      const g1 = grounded(a1);
      const g6 = grounded(a6);
      const n1 = g1.facts.length + g1.memories.length;
      const n6 = g6.facts.length + g6.memories.length;
      // None of month 1's figures lost. (Compared as said, not by fact id: when two facts hold the same value, the
      // checker credits the figure to the first it finds, so a "2" can move from one fact to another.)
      const said6 = new Set(extractNumbers(a6.text).map((n) => n.text));
      for (const n of extractNumbers(a1.text))
        expect(said6.has(n.text), `month 6 still says ${n.text}: ${question}`).toBe(true);
      if (n6 > n1) better += 1;
      rows.push(
        `| ${question} | ${a1.kind} | ${g1.facts.length} + ${g1.memories.length} = ${n1} | ${a6.kind} | ${g6.facts.length} + ${g6.memories.length} = ${n6} | ${n6 > n1 ? 'more specific' : 'NOT more specific'} |`,
      );
    }
    // The report, for docs/ai/memory-model.md (written to the test's output, not through the console).
    process.stdout.write(
      [
        '',
        '| Question | Month 1 | Grounded (facts + memories) | Month 6 | Grounded (facts + memories) | Result |',
        '| --- | --- | --- | --- | --- | --- |',
        ...rows,
        `| **${better} of ${QUESTIONS.length}** more specific; every answer passed the number checker first time | | | | | |`,
        '',
        '',
      ].join('\n'),
    );
    expect(better).toBe(QUESTIONS.length);
  });
});
