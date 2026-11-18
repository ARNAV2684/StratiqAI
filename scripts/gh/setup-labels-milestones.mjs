#!/usr/bin/env node
// Creates the labels and milestones the plan asks for (S0.1.6). Safe to re-run.
import { execFileSync } from 'node:child_process';

const REPO = 'ARNAV2684/StratiqAI';
const gh = (args) => {
  try {
    return execFileSync('gh', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch (e) {
    return `ERR ${String(e.stderr ?? e.message).trim()}`;
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const labels = [
  ['§1', '1d76db', 'Main website'],
  ['§2', '0e8a16', 'Client app experience'],
  ['§3', 'd93f0b', 'Accounts, admin and billing'],
  ['§4', '5319e7', 'Data in'],
  ['§5', 'fbca04', 'Engine'],
  ['§6', 'b60205', 'AI CFO and memory'],
  ['main-session', '333333', 'Main session: decisions, reviews, merges'],
  ['FE', 'c5def5', 'Frontend'],
  ['BE', 'bfdadc', 'Backend'],
  ['DB', 'd4c5f9', 'Database'],
  ['DOC', '0075ca', 'Documentation'],
  ['DEC', 'fef2c0', 'A decision to make'],
  ['SPIKE', 'f9d0c4', 'Short experiment to remove a risk'],
  ['OWNER', 'e99695', 'Needs the owner'],
  ['TEST', 'c2e0c6', 'Testing'],
  ['SEC', 'ee0701', 'Security'],
  ['blocked', '000000', 'Waiting on something only Arnav or the owner can provide'],
  ['awaiting-sign-off', 'ffffff', 'Built; waiting for Arnav or the owner to approve'],
];
for (const [name, color, description] of labels) {
  const out = gh([
    'label',
    'create',
    name,
    '-R',
    REPO,
    '--color',
    color,
    '--description',
    description,
    '--force',
  ]);
  console.log(`label ${name}: ${out.startsWith('ERR') ? out : 'ok'}`);
  await sleep(400);
}

const milestones = [
  [
    'S0 · Home base',
    'Private repo with docs, every account in hand, decisions settled, risky unknowns tested',
  ],
  ['S1 · Skeleton that runs', 'One command starts the whole product locally, guarded by tests and CI'],
  [
    'S2 · Feels like home, designed',
    'A clickable prototype founders recognise at first sight, plus the design system',
  ],
  [
    'S3 · Accounts, invites, admin',
    'A lead goes from the website form to a client who set their own password',
  ],
  [
    'S4 · Onboarding and billing',
    'A new client completes onboarding on test data; billing kept apart from connectors',
  ],
  ['S5 · One shape for data', 'Canonical schema, raw store and metric map; practice company and answer key'],
  ['S6 · Live Stripe', 'One click connects Stripe; 24 months load; changes arrive nightly and on demand'],
  ['S7 · Live QuickBooks', 'One click connects QuickBooks; 24 months load; totals match QuickBooks'],
  ['S8 · Engine v1', 'Every agreed metric calculated once per run, saved forever, matching the answer key'],
  ['S9 · Dashboard on real numbers', 'The familiar dashboard shows the saved run with drill-down'],
  [
    'S10 · Scenarios and financial memory',
    'Try a Custom scenario, save it with a reason, see every past change',
  ],
  ['S11 · Grounded AI CFO', 'Answers only from saved numbers, cites sources and data age'],
  ['S12 · Memory that compounds', 'Remembers decisions, plans and context; answers better over time'],
  ['S13 · Watch', 'Nightly checks fill Action required; one morning email'],
  ['S14 · Hardening and trust', 'Security, privacy, audit and reliability fit for a real company'],
  ["S15 · Staging and owner's test", "Full product on staging passes the back-test and the owner's test"],
  ['S16 · First real founder', 'Production approvals in hand; first design partner using V1'],
  ['W1 · Website story', 'New site map, message and wireframes, honest about V1'],
  ['W2 · Build the site', 'New site built locally; early-access form feeds the admin console'],
  ['W3 · Launch the site', 'New site live, Framer retired, links and SEO intact'],
];
const existing = JSON.parse(gh(['api', `repos/${REPO}/milestones?state=all&per_page=100`]) || '[]');
const have = new Set(existing.map((m) => m.title));
for (const [title, description] of milestones) {
  if (have.has(title)) {
    console.log(`milestone ${title}: exists`);
    continue;
  }
  const out = gh([
    'api',
    `repos/${REPO}/milestones`,
    '-f',
    `title=${title}`,
    '-f',
    `description=${description}`,
    '--jq',
    '.number',
  ]);
  console.log(`milestone ${title}: ${out}`);
  await sleep(400);
}
