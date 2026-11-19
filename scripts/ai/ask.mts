// Ask the AI CFO a question from the command line, against the fixture company.
//   pnpm ai:ask "How long is my runway?"
// Uses the scripted stand-in model unless ANTHROPIC_API_KEY is set in the environment.
// No database is needed: it reads the fixture run in packages/ai/src/fixtures.
import {
  FIXTURE_COMPANY_ID,
  InMemoryRunReader,
  StandInModel,
  askCfo,
  createAnthropicModelClient,
  createDefaultChecker,
  fixtureCompany,
} from '../../packages/ai/src/index';

const question = process.argv.slice(2).join(' ').trim();
if (!question) {
  console.error('Usage: pnpm ai:ask "How long is my runway?"');
  process.exit(1);
}

const model = (await createAnthropicModelClient(process.env.ANTHROPIC_API_KEY)) ?? new StandInModel();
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
