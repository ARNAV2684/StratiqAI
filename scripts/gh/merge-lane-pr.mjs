#!/usr/bin/env node
// Main-session helper: review summary + merge for a lane's pull request.
// Usage: node scripts/gh/merge-lane-pr.mjs <pr-number> [--allow "apps/web/,docs/website/"] [--dry]
// Refuses to merge when CI isn't green, when the PR conflicts with main, when a file sits outside
// the allowed folders (if --allow is given), or when the diff adds something shaped like a secret.
import { execFileSync } from 'node:child_process';
import { scanDiff } from '../hooks/secret-scan.mjs';

const REPO = 'ARNAV2684/StratiqAI';
const args = process.argv.slice(2);
const pr = args[0];
const dry = args.includes('--dry');
const allowAt = args.indexOf('--allow');
const allow = allowAt >= 0 ? args[allowAt + 1].split(',').map((s) => s.trim()) : null;
const run = (a) =>
  execFileSync('gh', a, {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 512 * 1024 * 1024,
  }).trim();

const info = JSON.parse(
  run([
    'pr',
    'view',
    pr,
    '-R',
    REPO,
    '--json',
    'title,state,mergeable,headRefName,files,statusCheckRollup,commits,additions,deletions',
  ]),
);
const ci = info.statusCheckRollup.map((c) => c.conclusion || c.status);
const files = info.files.map((f) => f.path);
const dirs = {};
for (const f of files) {
  const d = f.split('/').slice(0, 2).join('/');
  dirs[d] = (dirs[d] ?? 0) + 1;
}
console.log(`#${pr} ${info.title}  [${info.headRefName}]`);
console.log(`  state=${info.state} mergeable=${info.mergeable} ci=${ci.join(',') || 'none'}`);
console.log(`  ${info.commits.length} commits, ${files.length} files, +${info.additions} -${info.deletions}`);
console.log(
  '  ' +
    Object.entries(dirs)
      .map(([d, n]) => `${d}(${n})`)
      .join(' '),
);
const badMessages = info.commits
  .map((c) => c.messageHeadline)
  .filter(
    (m) =>
      !/^([SW]\d+(\.\d+){0,2}|feat|fix|docs|chore|test|refactor|perf|ci|build|style)(\([^)]*\))?!?: /.test(
        m,
      ) && !/^Merge /.test(m),
  );
if (badMessages.length) console.log('  commit messages off-pattern: ' + badMessages.slice(0, 3).join(' | '));

const problems = [];
if (info.state !== 'OPEN') problems.push(`state is ${info.state}`);
if (info.mergeable !== 'MERGEABLE') problems.push(`mergeable is ${info.mergeable}`);
if (!ci.length || ci.some((c) => c !== 'SUCCESS')) problems.push(`CI is ${ci.join(',') || 'missing'}`);
if (allow) {
  const outside = files.filter((f) => !allow.some((a) => f.startsWith(a)));
  if (outside.length)
    problems.push(
      `files outside the lane: ${outside.slice(0, 8).join(', ')}${outside.length > 8 ? ' …' : ''}`,
    );
}
const forbidden = files.filter((f) => /(^|\/)\.env(\.|$)(?!example)/.test(f) && !f.endsWith('.env.example'));
if (forbidden.length) problems.push(`env files in the diff: ${forbidden.join(', ')}`);
const findings = scanDiff(run(['pr', 'diff', pr, '-R', REPO]));
if (findings.length)
  problems.push(
    `secret-shaped text: ${findings
      .map((f) => `${f.file} (${f.rule})`)
      .slice(0, 5)
      .join('; ')}`,
  );

if (problems.length) {
  console.log('  NOT MERGED: ' + problems.join(' | '));
  process.exit(2);
}
if (dry) {
  console.log('  ok to merge (dry run)');
  process.exit(0);
}
run(['pr', 'merge', pr, '-R', REPO, '--merge', '--delete-branch']);
console.log('  MERGED');
