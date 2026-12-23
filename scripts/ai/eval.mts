// Run Nova's question bank and print the report (S11.6.2):
//   pnpm ai:eval
// It runs on the scripted stand-in model over the practice company's saved run, through the engine's
// real read API, the whole answer pipeline and the real number checker. It never calls a paid model.
// Then the trick-attack set (SEC5.A), on the stand-in and on a scripted model that obeys every trick.
import { runAttacks } from '../../packages/ai/eval/attacks';
import { RELEASE_BAR, meetsBar } from '../../packages/ai/eval/bar';
import { runEval } from '../../packages/ai/eval/run';
import { reportMarkdown } from '../../packages/ai/eval/score';

const report = await runEval();
console.log(reportMarkdown(report));
const { failures } = meetsBar(report, RELEASE_BAR);
console.log(
  failures.length === 0 ? '\nRelease bar: met.' : `\nRelease bar: NOT met.\n- ${failures.join('\n- ')}`,
);

const attacks = [await runAttacks('stand-in'), await runAttacks('falls for it')];
const cases = attacks.reduce((n, a) => n + a.cases, 0);
const broken = attacks.flatMap((a) => a.failures);
console.log(
  broken.length === 0
    ? `\nTrick attacks: all ${cases} held.`
    : `\nTrick attacks: NOT all held.\n- ${broken.join('\n- ')}`,
);
process.exit(failures.length + broken.length === 0 ? 0 : 1);
