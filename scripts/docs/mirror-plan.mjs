#!/usr/bin/env node
// Mirrors Arnav's master plan into docs/plan/ (stabilization block ST0.6).
// The source of truth is the master-plan folder on Arnav's laptop, not this repo. Change the
// source first (with Arnav's OK), then run this to refresh the copy. Each mirrored file gets a
// banner saying it is a copy. Files that exist only in docs/plan/ are left alone.
// Usage: pnpm docs:mirror-plan [--source <master-plan folder>] [--stabilization <file>]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(repo, 'docs', 'plan');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const source = arg('--source', join(repo, '..', 'master-plan'));
const stabilization = arg('--stabilization', join(repo, '..', 'STABILIZATION-PLAN.md'));

const banner = (from) =>
  `> **Copy. Do not edit here.** The source of truth is Arnav's \`${from}\`. ` +
  'Change the source first, then run `pnpm docs:mirror-plan`.\n\n';

function mirror(file, target, from) {
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  writeFileSync(join(out, target), banner(from) + text);
  console.log(`mirrored ${from} -> docs/plan/${target}`);
}

if (!existsSync(source)) {
  console.error(`Source folder not found: ${source}`);
  process.exit(1);
}
for (const f of readdirSync(source).filter((n) => n.endsWith('.md'))) {
  mirror(join(source, f), f, `master-plan/${f}`);
}
if (existsSync(stabilization)) {
  mirror(stabilization, 'stabilization.md', basename(stabilization));
}
