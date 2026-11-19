#!/usr/bin/env node
// Main-session helper: watch the open lane pull requests and merge each one that is ready.
// "Ready" = CI green, no conflict with main, only files inside its lane's folders, nothing secret-shaped.
// Stacked PRs of one lane merge in number order; a lane waits behind its first PR that isn't ready.
// Exits after a pass that merged something, when a PR needs attention (conflict, red CI, stray files),
// or after --minutes (default 25) with nothing to do.
// Usage: node scripts/gh/merge-queue.mjs [--minutes 25]
import { execFileSync, spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'ARNAV2684/StratiqAI';
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const shared = [
  'docs/sprints/lanes/',
  'docs/decisions/',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'package.json',
  '.env.example',
  '.prettierignore',
  '.github/workflows/',
];
const LANES = [
  { name: 'website', branch: /^w\d/, allow: ['apps/web/', 'docs/website/', 'e2e/web-'] },
  {
    name: 'design',
    branch: /^s2-/,
    allow: [
      'packages/ui/',
      'docs/design/',
      'apps/app/src/app/design/',
      'apps/app/src/app/prototype/',
      'e2e/design-',
      'apps/app/package.json',
      'apps/app/next.config.ts',
    ],
  },
  {
    name: 'engine',
    branch: /^s(5-[1345]|8)-/,
    allow: [
      'packages/engine/',
      'fixtures/',
      'scripts/fixtures/',
      'scripts/docs/',
      'docs/data/',
      'docs/engine/',
    ],
  },
  {
    name: 'accounts',
    branch: /^s([34]|5-2)-/,
    allow: [
      'supabase/',
      'apps/app/',
      'packages/billing/',
      'packages/email/',
      'packages/db/',
      'packages/jobs/',
      'docs/api/',
      'docs/security/',
      'docs/architecture/',
      'docs/runbooks/',
      'e2e/app-',
      'scripts/db/',
      'scripts/billing/',
      'scripts/dev.mjs',
      'scripts/setup-env.mjs',
      'playwright.config.ts',
    ],
  },
  {
    name: 'connectors',
    branch: /^s[67]-/,
    allow: [
      'packages/connectors/',
      'scripts/connectors/',
      'docs/architecture/connectors.md',
      'docs/runbooks/quickbooks.md',
      'docs/runbooks/stripe-data.md',
      'docs/data/stripe-mrr-reconciliation.md',
      'docs/data/qb-export-check.md',
    ],
  },
];
const gh = (a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const minutesAt = process.argv.indexOf('--minutes');
const deadline = Date.now() + (minutesAt > 0 ? Number(process.argv[minutesAt + 1]) : 25) * 60_000;

while (Date.now() < deadline) {
  let prs;
  try {
    prs = JSON.parse(
      gh([
        'pr',
        'list',
        '-R',
        REPO,
        '--state',
        'open',
        '--limit',
        '100',
        '--json',
        'number,headRefName,title',
      ]),
    );
  } catch (e) {
    console.log(`(GitHub not reachable: ${String(e.message).slice(0, 80)}; retrying)`);
    await sleep(30_000);
    continue;
  }
  prs.sort((a, b) => a.number - b.number);
  let merged = 0;
  const attention = [];
  const stuckLanes = new Set();
  for (const pr of prs) {
    const lane = LANES.find((l) => l.branch.test(pr.headRefName));
    if (!lane) {
      attention.push(`#${pr.number} ${pr.headRefName}: no lane matches this branch`);
      continue;
    }
    if (stuckLanes.has(lane.name)) continue; // keep stack order
    const r = spawnSync(
      process.execPath,
      [join(here, 'merge-lane-pr.mjs'), String(pr.number), '--allow', [...lane.allow, ...shared].join(',')],
      { encoding: 'utf8' },
    );
    const out = (r.stdout + r.stderr).trim();
    if (r.status === 0) {
      merged++;
      console.log(out);
      await sleep(4000); // let GitHub recompute the next PR's mergeability
    } else {
      stuckLanes.add(lane.name);
      const why = (
        out.split('\n').find((l) => l.includes('NOT MERGED')) ??
        out.split('\n').pop() ??
        ''
      ).trim();
      const waiting =
        /CI is (IN_PROGRESS|QUEUED|PENDING|missing|,|IN_PROGRESS,)*$/.test(why) ||
        /CI is [A-Z_,]*(IN_PROGRESS|QUEUED|PENDING)/.test(why) ||
        /mergeable is UNKNOWN/.test(why);
      if (!waiting) attention.push(`#${pr.number} [${lane.name}] ${pr.title} → ${why}`);
    }
  }
  if (merged) {
    spawnSync('git', ['pull', '-q', '--prune'], { cwd: root });
    console.log(`Merged ${merged} PR(s).`);
  }
  if (attention.length) {
    console.log('NEEDS ATTENTION:\n  ' + attention.join('\n  '));
    process.exit(merged ? 0 : 3);
  }
  if (merged) process.exit(0);
  await sleep(45_000);
}
console.log('Nothing ready to merge in this window.');
