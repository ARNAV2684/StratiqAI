#!/usr/bin/env node
// Main-session helper: push the current chunk branch, open its PR, wait for CI, merge with a merge
// commit, delete the branch and return to an up-to-date main.
//
// Usage:
//   node scripts/gh/ship.mjs --title "S1.2 · Supabase local" --body pr.md \
//        [--close S1.2.1,S1.2.2] [--blocked "S1.2.9=needs Intuit keys (Arnav)"] [--local-checks results.txt]
//
// --close    block IDs finished by this PR (adds "Closes #n" lines)
// --blocked  block IDs left open: labels the issue `blocked` and comments the reason (repeatable)
// --local-checks  file with local check output, pasted into the PR when CI can't run
// Never merges on red CI.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const REPO = 'ARNAV2684/StratiqAI';
const args = process.argv.slice(2);
const opt = (name) => {
  const out = [];
  args.forEach((a, i) => a === `--${name}` && out.push(args[i + 1]));
  return out;
};
const run = (cmd, a, o = {}) =>
  execFileSync(cmd, a, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], ...o }).trim();
const tryRun = (cmd, a) => {
  try {
    return run(cmd, a);
  } catch (e) {
    return `ERR ${String(e.stderr || e.stdout || e.message).trim()}`;
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const title = opt('title')[0];
const bodyPath = opt('body')[0];
if (!title || !bodyPath) {
  console.error('Need --title and --body');
  process.exit(1);
}
const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
if (branch === 'main') {
  console.error('Refusing to ship from main');
  process.exit(1);
}
if (run('git', ['status', '--porcelain', '--untracked-files=no'])) {
  console.error('Tracked files have uncommitted changes');
  process.exit(1);
}

const issues = JSON.parse(
  run('gh', [
    'issue',
    'list',
    '-R',
    REPO,
    '--state',
    'all',
    '--limit',
    '1000',
    '--json',
    'title,number,state',
  ]),
);
const numberOf = (id) => issues.find((i) => i.title.startsWith(`${id} `))?.number;

let body = readFileSync(bodyPath, 'utf8');
const closeIds = opt('close')
  .flatMap((s) => s.split(','))
  .map((s) => s.trim())
  .filter(Boolean);
const closes = closeIds.map((id) => [id, numberOf(id)]).filter(([, n]) => n);
if (closes.length) body += `\n\n## Closes\n${closes.map(([id, n]) => `Closes #${n} (${id})`).join('\n')}\n`;
const local = opt('local-checks')[0];
if (local)
  body += `\n\n## Local check results (CI could not run)\n\`\`\`\n${readFileSync(local, 'utf8').slice(-6000)}\n\`\`\`\n`;
const tmp = mkdtempSync(join(tmpdir(), 'ship-'));
const bodyFile = join(tmp, 'body.md');
writeFileSync(bodyFile, body);

console.log(tryRun('git', ['push', '-u', 'origin', branch]).split('\n').slice(-1)[0]);
let pr = tryRun('gh', [
  'pr',
  'create',
  '-R',
  REPO,
  '--base',
  'main',
  '--head',
  branch,
  '--title',
  title,
  '--body-file',
  bodyFile,
]);
if (pr.startsWith('ERR') && /already exists/i.test(pr)) {
  // Re-running after a CI fix: reuse the open PR for this branch.
  pr = run('gh', ['pr', 'view', branch, '-R', REPO, '--json', 'url', '--jq', '.url']);
} else if (pr.startsWith('ERR')) {
  console.error(pr);
  process.exit(1);
}
const prNumber = pr.split('/').pop();
console.log(`PR ${pr}`);

// Wait for CI (if any workflow reports checks).
await sleep(12000);
let state = 'none';
for (let i = 0; i < 120; i++) {
  const out = tryRun('gh', ['pr', 'checks', prNumber, '-R', REPO, '--json', 'name,bucket']);
  if (out.startsWith('ERR')) {
    state = /no checks reported/i.test(out) ? 'none' : 'error';
    if (state === 'none' && i < 2) {
      await sleep(8000);
      continue;
    }
    if (state === 'error') console.error(out);
    break;
  }
  const checks = JSON.parse(out);
  if (checks.length === 0) {
    state = 'none';
    break;
  }
  if (checks.some((c) => c.bucket === 'fail' || c.bucket === 'cancel')) {
    state = 'fail';
    console.error(
      'CI failed: ' +
        checks
          .filter((c) => c.bucket !== 'pass')
          .map((c) => `${c.name}=${c.bucket}`)
          .join(', '),
    );
    break;
  }
  if (checks.every((c) => c.bucket === 'pass' || c.bucket === 'skipping')) {
    state = 'pass';
    break;
  }
  state = 'pending';
  await sleep(15000);
}
console.log(`CI: ${state}`);
if (state === 'fail' || state === 'pending' || state === 'error') {
  console.error(
    `Not merging PR #${prNumber}. Fix CI and run: gh pr merge ${prNumber} --merge --delete-branch`,
  );
  process.exit(2);
}
if (state === 'none' && !local && !args.includes('--no-ci-ok')) {
  console.error('No CI checks reported. Re-run with --local-checks <file> or --no-ci-ok (docs-only).');
  process.exit(3);
}

const merged = tryRun('gh', ['pr', 'merge', prNumber, '-R', REPO, '--merge', '--delete-branch']);
if (merged.startsWith('ERR')) {
  console.error(merged);
  process.exit(1);
}
// In a secondary worktree `main` is checked out elsewhere: leave the local branch alone there.
const inWorktree = args.includes('--worktree');
if (!inWorktree) {
  run('git', ['checkout', '-q', 'main']);
  run('git', ['pull', '-q', '--prune']);
  tryRun('git', ['branch', '-D', branch]);
}

// Private repos on the free plan don't always auto-close from the PR body, so close explicitly.
for (const [id, n] of closes) {
  tryRun('gh', ['issue', 'close', String(n), '-R', REPO, '--comment', `Done in #${prNumber}.`]);
  await sleep(700);
}
for (const b of opt('blocked')) {
  const [id, ...why] = b.split('=');
  const n = numberOf(id.trim());
  if (!n) continue;
  tryRun('gh', ['issue', 'edit', String(n), '-R', REPO, '--add-label', 'blocked']);
  tryRun('gh', [
    'issue',
    'comment',
    String(n),
    '-R',
    REPO,
    '--body',
    `**Blocked** (prepared in #${prNumber}): ${why.join('=')}`,
  ]);
  await sleep(700);
}
console.log(
  `Merged #${prNumber}${inWorktree ? ' (worktree: run `git pull` in the main checkout)' : `; on main at ${run('git', ['log', '--oneline', '-1'])}`}`,
);
