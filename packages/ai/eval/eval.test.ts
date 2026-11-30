// S11.6.1, S11.6.2, S11.6.4 · The question bank, its expected numbers, and the release bar.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RELEASE_BAR, meetsBar } from './bar';
import { QUESTIONS } from './questions';
import { runEval } from './run';
import { reportMarkdown } from './score';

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

describe('a run of the bank, scored (S11.6.2) against the release bar (S11.6.4)', () => {
  it('meets the release bar on the stand-in model over the real read API', async () => {
    const report = await runEval();
    const result = meetsBar(report, RELEASE_BAR);
    expect(result.failures, `\n${reportMarkdown(report)}`).toEqual([]);
  }, 60_000);
});
