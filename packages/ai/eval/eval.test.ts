// S11.6.1, S11.6.2, S11.6.4 · The question bank, its expected numbers, and the release bar.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PROPOSED_NEW_CHECKS, RELEASE_BAR, meetsBar } from './bar';
import { QUESTIONS } from './questions';
import { answerQuestion, runEval } from './run';
import { reportMarkdown, scoreAnswer } from './score';

const KEY_FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  'docs',
  'data',
  'answer-key.csv',
);

/** The answer key's rows, read as text: `metric|period|scenario` → the value as written. */
function answerKey(): Map<string, string> {
  const rows = new Map<string, string>();
  const [, ...lines] = readFileSync(KEY_FILE, 'utf8').replace(/\r\n/g, '\n').trimEnd().split('\n');
  for (const line of lines) {
    const [metric, period, scenario, value] = line.split(',');
    rows.set(`${metric}|${period}|${scenario}`, value ?? '');
  }
  return rows;
}

describe('the question bank (S11.6.1)', () => {
  it('holds more than 50 founder questions, across every kind the plan names', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    const categories = new Set(QUESTIONS.map((q) => q.category));
    for (const c of [
      'runway',
      'burn',
      'revenue',
      'stripe_gap',
      'drivers',
      'scenarios',
      'missing',
      'refusal',
      'do_request',
      'clarify',
    ])
      expect(categories).toContain(c);
  });

  it('every expected number is the answer key row itself', () => {
    const key = answerKey();
    for (const q of QUESTIONS)
      for (const e of q.expect.numbers ?? [])
        expect(
          key.get(`${e.metric}|${e.period}|${e.scenario ?? ''}`),
          `${q.id}: ${e.metric} ${e.period}`,
        ).toBe(String(e.value));
  });
});

describe('the eval adds (S11.8.6): each check catches a wrong answer', () => {
  const question = (id: string) => QUESTIONS.find((q) => q.id === id)!;

  it("evidence: the counts must be the read API's, for the headline number", async () => {
    const q = question('burn-1');
    const { answer, packs, truth } = await answerQuestion(q);
    expect(scoreAnswer(q, answer, packs, truth).checks.evidence).toBe(true);
    const off = {
      ...answer,
      evidence: { ...answer.evidence!, quickbooksRows: answer.evidence!.quickbooksRows + 1 },
    };
    expect(scoreAnswer(q, off, packs, truth).checks.evidence).toBe(false);
    const { evidence: _gone, ...none } = answer;
    expect(scoreAnswer(q, none, packs, truth).checks.evidence).toBe(false);
  });

  it('clarify: asked when it should be, and only then', async () => {
    const asks = question('clarify-1');
    const asked = await answerQuestion(asks);
    expect(scoreAnswer(asks, asked.answer, asked.packs, asked.truth).checks.clarify).toBe(true);
    const plain = question('burn-1');
    const answered = await answerQuestion(plain);
    expect(scoreAnswer(plain, answered.answer, answered.packs, answered.truth).checks.clarify).toBe(true);
    const askedWrongly = { ...answered.answer, kind: 'clarify' as const };
    expect(scoreAnswer(plain, askedWrongly, answered.packs, answered.truth).checks.clarify).toBe(false);
    const notAsked = { ...asked.answer, kind: 'answer' as const };
    expect(scoreAnswer(asks, notAsked, asked.packs, asked.truth).checks.clarify).toBe(false);
  });

  it('sure: the level must match the facts, with a reason and no percentage', async () => {
    const q = question('runway-1');
    const { answer, packs, truth } = await answerQuestion(q);
    expect(scoreAnswer(q, answer, packs, truth).checks.sure).toBe(true);
    const wrong = { ...answer, howSure: { level: 'high' as const, reasons: ['Sure.'] } };
    expect(scoreAnswer(q, wrong, packs, truth).checks.sure).toBe(false);
    const percent = { ...answer, howSure: { level: 'low' as const, reasons: ['About 80% sure.'] } };
    expect(scoreAnswer(q, percent, packs, truth).checks.sure).toBe(false);
  });
});

describe('a run of the bank, scored (S11.6.2) against the release bar (S11.6.4)', () => {
  it('meets the release bar on the stand-in model over the real read API', async () => {
    const report = await runEval();
    const result = meetsBar(report, RELEASE_BAR);
    expect(result.failures, `\n${reportMarkdown(report)}`).toEqual([]);
  }, 60_000);

  it('the three new checks (S11.8.6) meet the bar proposed to Arnav on the stand-in, though not yet enforced', async () => {
    const report = await runEval();
    const result = meetsBar(report, { ...PROPOSED_NEW_CHECKS, questions: 0 });
    expect(result.failures, `\n${reportMarkdown(report)}`).toEqual([]);
    for (const check of ['evidence', 'clarify', 'sure'] as const)
      expect(report.rates[check].of).toBeGreaterThan(0);
  }, 60_000);
});
