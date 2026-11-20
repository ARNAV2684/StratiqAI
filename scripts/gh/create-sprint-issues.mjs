#!/usr/bin/env node
// Creates one GitHub issue per block of a sprint, read from the sprint's own page in docs/plan/sprints/
// (since 20 Nov 2026; before that the blocks lived in the phase files 01-07, now short index pages).
// Usage: node scripts/gh/create-sprint-issues.mjs S3 [--dry]
// Safe to re-run: blocks that already have an issue (same ID at the start of the title) are skipped.
// Paced to stay well inside GitHub's content-creation limits (about 80 a minute).
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const REPO = 'ARNAV2684/StratiqAI';
const PROJECT = 'StratiqAI V1'; // the Project board, https://github.com/users/ARNAV2684/projects/2 (needs the gh `project` scope)
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sprint = process.argv[2];
const dry = process.argv.includes('--dry');
if (!/^[SW]\d+$/.test(sprint ?? '')) {
  console.error('Usage: node scripts/gh/create-sprint-issues.mjs S3 [--dry]');
  process.exit(1);
}

const TAGS = ['FE', 'BE', 'DB', 'DOC', 'DEC', 'SPIKE', 'OWNER', 'TEST', 'SEC'];
const gh = (args, input) =>
  execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- read the plan: one page per sprint (S00-home-base.md, S10-…, W1-…) ---
const sprintsDir = join(root, 'docs', 'plan', 'sprints');
const prefix = `${sprint.replace(/^S(\d)$/, 'S0$1')}-`;
const page = readdirSync(sprintsDir).find((f) => f.startsWith(prefix) && f.endsWith('.md'));
if (!page) {
  console.error(`Sprint ${sprint} not found in docs/plan/sprints`);
  process.exit(1);
}
const section = { file: `sprints/${page}`, text: readFileSync(join(sprintsDir, page), 'utf8') };
const sprintTitle = (section.text.match(/^# (.+)$/m) ?? [, sprint])[1].trim();
const sectionsLine = (section.text.match(/\*\*Sections:\*\*([^\n]*)/) ?? [, ''])[1];
const sectionLabels = [...new Set(sectionsLine.match(/§\d/g) ?? [])];
if (/Main session/i.test(sectionsLine)) sectionLabels.push('main-session');

const blocks = [];
let chunk = '';
for (const line of section.text.split('\n')) {
  const c = line.match(/^### ([SW]\d+\.\d+) · (.*)$/);
  if (c) chunk = `${c[1]} · ${c[2]}`;
  const b = line.match(/^\| ([SW]\d+\.\d+\.\d+) \| (.*) \| (.*) \|$/);
  if (b) {
    const tags = TAGS.filter((t) => new RegExp('`' + t + '`').test(b[2]));
    const plain = b[2].replace(/`(FE|BE|DB|DOC|DEC|SPIKE|OWNER|TEST|SEC)`\s*/g, '').replace(/\*\*/g, '');
    blocks.push({ id: b[1], text: b[2], plain, done: b[3], tags, chunk });
  }
}

// --- milestone -----------------------------------------------------------
const milestones = JSON.parse(gh(['api', `repos/${REPO}/milestones?state=all&per_page=100`]));
const ms = milestones.find((m) => m.title.startsWith(`${sprint} ·`));
if (!ms) {
  console.error(`Milestone for ${sprint} is missing. Run scripts/gh/setup-labels-milestones.mjs first.`);
  process.exit(1);
}

// --- existing issues -----------------------------------------------------
const existing = JSON.parse(
  gh(['issue', 'list', '-R', REPO, '--state', 'all', '--limit', '1000', '--json', 'title,number']),
);
const have = new Set(existing.map((i) => i.title.split(' ')[0]));

const tmp = mkdtempSync(join(tmpdir(), 'issues-'));
let made = 0;
for (const b of blocks) {
  if (have.has(b.id)) continue;
  const short = b.plain.length > 90 ? b.plain.slice(0, 87).replace(/\s+\S*$/, '') + '…' : b.plain;
  const title = `${b.id} · ${short}`;
  const body = [
    `**Sprint:** ${sprintTitle}`,
    `**Chunk:** ${b.chunk}`,
    '',
    '## Block',
    b.text,
    '',
    '## Done when',
    b.done,
    '',
    `Plan: [\`docs/plan/${section.file}\`](../blob/main/docs/plan/${section.file})`,
  ].join('\n');
  const labels = [...sectionLabels, ...b.tags];
  if (dry) {
    console.log(`[dry] ${title}  [${labels.join(', ')}]`);
    made++; // counts what a real run would create, so the summary below is true in a dry run too
    continue;
  }
  const bodyFile = join(tmp, `${b.id}.md`);
  writeFileSync(bodyFile, body);
  const args = [
    'issue',
    'create',
    '-R',
    REPO,
    '--title',
    title,
    '--body-file',
    bodyFile,
    '--milestone',
    ms.title,
  ];
  for (const l of labels) args.push('--label', l);
  args.push('--project', PROJECT); // lands in "Backlog" (the board's "item added" automation)
  const url = gh(args);
  console.log(`${b.id} -> ${url}`);
  made++;
  await sleep(1500);
}
console.log(
  `${sprint}: ${blocks.length} blocks, ${made} issues ${dry ? 'would be created' : 'created'}, ${blocks.length - made} already existed${dry ? ' (dry run)' : ''}.`,
);
