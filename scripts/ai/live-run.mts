// A small, capped run of the question bank on real Claude (polish item 13; Arnav, 4 Dec 2026: "Up to $2",
// "Use sonet at medium effort", then "Go").
//   pnpm exec tsx scripts/ai/live-run.mts --max-usd 2 --out <file.md> runway-1 cash-1 …
// It is charged. It runs only with ANTHROPIC_API_KEY in the environment (never printed) and stops before a
// question that could take the total past --max-usd: each question is itself capped at $0.15 by the
// pipeline, so the run can't pass the cap. Same practice company, read API, pipeline, number checker and
// scoring as `pnpm ai:eval`; only the model is real. The report is written for Arnav to read on his phone.
import { writeFileSync } from 'node:fs';
import { createAnthropicModelClient, DEFAULT_QUESTION_LIMITS } from '../../packages/ai/src/index';
import { answerQuestion } from '../../packages/ai/eval/run';
import { InMemoryCheckerLog } from '../../packages/ai/src/checker/contract';
import { QUESTIONS } from '../../packages/ai/eval/questions';
import { scoreAnswer } from '../../packages/ai/eval/score';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const maxUsd = Number(flag('--max-usd') ?? '2');
const out = flag('--out') ?? 'live-run.md';
const ids = args;

const model = await createAnthropicModelClient(process.env.ANTHROPIC_API_KEY);
if (!model) {
  console.error('No ANTHROPIC_API_KEY: nothing was run, nothing was charged.');
  process.exit(1);
}
const questions = ids.map((id) => {
  const q = QUESTIONS.find((x) => x.id === id);
  if (!q) throw new Error(`No question "${id}" in the bank`);
  return q;
});

const usd = (micro: number) => `$${(micro / 1_000_000).toFixed(4)}`;
const capMicro = Math.round(maxUsd * 1_000_000);
const perQuestion = DEFAULT_QUESTION_LIMITS.costLimitMicroUsd;
let spent = 0;
const parts: string[] = [];
const rows: string[] = [];
let skipped = 0;

for (const q of questions) {
  if (spent + perQuestion > capMicro) {
    skipped++;
    continue;
  }
  const started = Date.now();
  const log = new InMemoryCheckerLog();
  const { answer, packs, truth } = await answerQuestion(q, model, log);
  const score = scoreAnswer(q, answer, packs, truth);
  spent += answer.meta.costMicroUsd;
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.error(
    `  · ${q.id}: ${score.passed ? 'pass' : 'FAIL'} · ${usd(answer.meta.costMicroUsd)} · ${secs}s`,
  );
  rows.push(
    `| ${q.id} | ${score.passed ? 'pass' : '**fail**'} | ${answer.kind} | ${answer.meta.steps} | ${usd(answer.meta.costMicroUsd)} | ${secs}s |`,
  );
  const failed = Object.entries(score.checks)
    .filter(([, ok]) => ok === false)
    .map(([name]) => name);
  parts.push(
    [
      `### ${q.id} · ${q.question}`,
      '',
      answer.text,
      '',
      ...(answer.tiles.length
        ? [
            '**Numbers shown:** ' +
              answer.tiles.map((t) => `${t.term ?? t.label} ${t.display} (${t.when})`).join('; '),
            '',
          ]
        : []),
      ...(answer.howSure ? [`**How sure:** ${answer.howSure.level}`, ''] : []),
      `**Check:** ${score.passed ? 'passed' : `failed (${failed.join(', ')})`}${score.notes.length ? `. ${score.notes.join(' ')}` : ''}`,
      '',
      `**Number checker:** ${answer.meta.checker.passedFirstTime ? 'passed first time' : `passed after ${answer.meta.checker.attempts} tries`} · **tools:** ${answer.meta.toolCalls.map((c) => c.name).join(', ') || 'none'} · **cost:** ${usd(answer.meta.costMicroUsd)} (${answer.meta.usage.inputTokens} in, ${answer.meta.usage.cacheReadTokens ?? 0} from cache, ${answer.meta.usage.cacheWriteTokens ?? 0} cached, ${answer.meta.usage.outputTokens} out)`,
      '',
      ...log.entries.map(
        (e) =>
          `**Draft ${e.attempt} turned down by the number checker:** ${e.failures.map((f) => `"${f.text}" (${f.reason})`).join('; ')}\n`,
      ),
    ].join('\n'),
  );
}

const passed = rows.filter((r) => r.includes('| pass |')).length;
const report = [
  `# Nova on real Claude: a small run`,
  '',
  `Model: ${model.id}, effort medium. Practice company (Fernhollow), as of 19 Nov 2026. Same checks as the free question bank.`,
  '',
  `**${passed} of ${rows.length} passed.** Total cost **${usd(spent)}** (cap ${usd(capMicro)}), about ${usd(rows.length ? spent / rows.length : 0)} a question.${skipped ? ` ${skipped} question(s) skipped to stay under the cap.` : ''}`,
  '',
  '| Question | Check | Kind | Steps | Cost | Time |',
  '| --- | --- | --- | --- | --- | --- |',
  ...rows,
  '',
  '## The answers',
  '',
  ...parts,
].join('\n');
writeFileSync(out, report);
console.error(`\nSpent ${usd(spent)} on ${rows.length} questions. Report: ${out}`);
