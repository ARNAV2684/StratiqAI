// Ask the AI CFO a question from the command line, against the fixture company.
//   pnpm exec tsx scripts/ai/ask.mts "How long is my runway?"
// Uses the scripted stand-in model (free). With --live and ANTHROPIC_API_KEY set it calls Claude, which is
// charged: ask Arnav first.
// No database is needed: it reads the practice company's run as the engine saved it, behind the engine's
// real read API (packages/ai/src/testing/engine-source.ts), the same way the question bank does. The clock
// is fixed at the morning after that run (20 Nov 2026), so "how sure" judges the data's age as the bank does.
import {
  StandInModel,
  askCfo,
  createAnthropicModelClient,
  createDefaultChecker,
  engineRunReader,
} from '../../packages/ai/src/index';
import {
  ENGINE_COMPANY_ID,
  ENGINE_NOW,
  pretendEngineSource,
} from '../../packages/ai/src/testing/engine-source';

// A real model call is charged. It happens only with --live AND a key in the environment, and only
// after Arnav has been told why, how and what it costs, and said yes (30 Nov 2026).
const live = process.argv.includes('--live');
const question = process.argv
  .slice(2)
  .filter((a) => a !== '--live')
  .join(' ')
  .trim();
if (!question) {
  console.error('Usage: pnpm exec tsx scripts/ai/ask.mts "How long is my runway?"');
  process.exit(1);
}

const model =
  (live ? await createAnthropicModelClient(process.env.ANTHROPIC_API_KEY) : null) ?? new StandInModel();
if (live && model instanceof StandInModel)
  console.error('  · --live given but no ANTHROPIC_API_KEY: using the stand-in.');
const run = askCfo(
  { question },
  {
    companyId: ENGINE_COMPANY_ID,
    reader: engineRunReader({ source: pretendEngineSource().source }),
    model,
    checker: createDefaultChecker(),
    now: () => ENGINE_NOW,
  },
);
for (;;) {
  const next = await run.next();
  if (next.done) break;
  const e = next.value;
  if (e.type === 'status') console.error(`  · ${e.message}`);
  if (e.type === 'answer') {
    const a = e.answer;
    console.log(`\n${a.label ? `[${a.label}] ` : ''}${a.text}\n`);
    if (a.tiles.length > 0) {
      console.log('Tiles:');
      for (const t of a.tiles) {
        const change = t.change
          ? ` (${t.change.display}${t.change.share ? `, ${t.change.share}` : ''} from the month before)`
          : '';
        console.log(
          `  [${t.term ?? t.label}] ${t.display} ${t.when}${t.scenario !== 'actual' ? ` · ${t.scenario}` : ''}${change}`,
        );
      }
    }
    if (a.suggestions.length > 0) {
      console.log('What you could do:');
      for (const s of a.suggestions) console.log(`  - ${s.text}`);
    }
    if (a.nextStep) console.log(`Next step offered: [${a.nextStep.label}] "${a.nextStep.question}"`);
    if (a.evidence) console.log(a.evidence.text);
    if (a.howSure) console.log(`How sure: ${a.howSure.level}. ${a.howSure.reasons.join(' ')}`);
    if (a.steps.length > 0) {
      console.log('Steps taken:');
      for (const step of a.steps) console.log(`  ${step}`);
    }
    console.log(`\nkind: ${a.kind} · data as of: ${a.dataAsOf ?? 'n/a'}`);
    console.log(`sources: run ${a.sources.runIds.join(', ') || 'none'} · ${a.sources.factIds.length} facts`);
    console.log(`model: ${a.meta.model}${a.meta.standIn ? ' (stand-in, not a language model)' : ''}`);
  }
}
