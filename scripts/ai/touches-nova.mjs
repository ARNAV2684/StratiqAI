// S11.6.3 · Does a change touch Nova? CI runs the question bank on the stand-in when it does.
//   node scripts/ai/touches-nova.mjs <base-sha> <head-sha>   → prints "true" or "false"
// Nova's answers change when its own code changes (prompt, tools, checker, the bank, its scripts) or when
// what feeds it its numbers changes (the engine, the read API, the practice company, the answer key).
// The CI file counts too, so a change to the step runs it on its own pull request.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const NOVA_PATHS = [
  'packages/ai/',
  'scripts/ai/',
  'packages/engine/',
  'packages/db/src/engine-runs/',
  'fixtures/practice-company/',
  'docs/data/answer-key.csv',
  '.github/workflows/ci.yml',
  // A library version or a root script (`ai:eval` lives in the root package.json) can move an answer too.
  'pnpm-lock.yaml',
  'package.json',
];

/** True when any changed path is one that can change what Nova answers. */
export function touchesNova(paths) {
  return paths
    .map((p) => p.replaceAll('\\', '/'))
    .some((p) => NOVA_PATHS.some((n) => (n.endsWith('/') ? p.startsWith(n) : p === n)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head) {
    console.error('Usage: node scripts/ai/touches-nova.mjs <base-sha> <head-sha>');
    process.exit(2);
  }
  // execFileSync with arguments, never a shell string: the SHAs are passed as they are.
  const changed = execFileSync('git', ['diff', '--name-only', base, head], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  console.log(touchesNova(changed) ? 'true' : 'false');
}
