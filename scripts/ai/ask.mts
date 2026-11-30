// Ask the AI CFO a question from the command line, against the fixture company.
//   pnpm exec tsx scripts/ai/ask.mts "How long is my runway?"
// Uses the scripted stand-in model (free). With --live and ANTHROPIC_API_KEY set it calls Claude, which is
// charged: ask Arnav first.
// No database is needed: it reads the practice company's saved run (packages/ai/src/testing/practice-run.ts,
// built from docs/data/answer-key.csv).
import {
  InMemoryRunReader,
  StandInModel,
  askCfo,
  createAnthropicModelClient,
  createDefaultChecker,
} from '../../packages/ai/src/index';
import { FIXTURE_COMPANY_ID, fixtureCompany } from '../../packages/ai/src/testing/practice-run';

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
    companyId: FIXTURE_COMPANY_ID,
    reader: new InMemoryRunReader({ [FIXTURE_COMPANY_ID]: fixtureCompany() }),
    model,
    checker: createDefaultChecker(),
    now: () => new Date(),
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
    console.log(`kind: ${a.kind} · confidence: ${a.confidence} · data as of: ${a.dataAsOf ?? 'n/a'}`);
    console.log(`sources: run ${a.sources.runIds.join(', ') || 'none'} · ${a.sources.factIds.length} facts`);
    console.log(`model: ${a.meta.model}${a.meta.standIn ? ' (stand-in, not a language model)' : ''}`);
  }
}
