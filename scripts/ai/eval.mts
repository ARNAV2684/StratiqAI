// Run Nova's question bank and print the report (S11.6.2):
//   pnpm ai:eval
// It runs on the scripted stand-in model over the practice company's saved run, through the engine's
// real read API, the whole answer pipeline and the real number checker. It never calls a paid model.
import { RELEASE_BAR, meetsBar } from '../../packages/ai/eval/bar';
import { runEval } from '../../packages/ai/eval/run';
import { reportMarkdown } from '../../packages/ai/eval/score';

const report = await runEval();
console.log(reportMarkdown(report));
const { failures } = meetsBar(report, RELEASE_BAR);
console.log(
  failures.length === 0 ? '\nRelease bar: met.' : `\nRelease bar: NOT met.\n- ${failures.join('\n- ')}`,
);
process.exit(failures.length === 0 ? 0 : 1);
