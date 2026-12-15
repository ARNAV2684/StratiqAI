#!/usr/bin/env node
// Mirrors Arnav's master plan into docs/plan/ (stabilization block ST0.6; folders added on 20 Nov 2026;
// research/ added and briefings/ retired on 21 Nov 2026, when each sprint became one file, its page in sprints/).
// The source of truth is the master-plan folder on Arnav's laptop, not this repo. Change the
// source first (with Arnav's OK), then run this to refresh the copy. It copies the top-level
// Markdown files, plus every Markdown file inside FOLDERS with the same folder layout, so links
// between pages keep working. A folder that doesn't exist yet is skipped. Each mirrored file gets
// a banner saying it is a copy. Files that exist only in docs/plan/ are left alone.
// Usage: pnpm docs:mirror-plan [--source <master-plan folder>] [--stabilization <file>]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Master-plan folders whose Markdown is copied: one page per sprint (with the walk's notes at its end), the archive,
 * and the competitor study's written pages. Only Markdown is copied, so research screenshots stay on Arnav's laptop.
 */
export const FOLDERS = ['sprints', 'archive', 'research'];

/**
 * Top-level pages that never leave Arnav's laptop. The repo is public (ADR-0104), so the security report, the
 * security plan and anything named PRIVATE-… stay in master-plan only.
 */
export const PRIVATE_PAGE = /^(SECURITY|PRIVATE)-.*\.md$/i;

export const banner = (from) =>
  `> **Copy. Do not edit here.** The source of truth is Arnav's \`${from}\`. ` +
  'Change the source first, then run `pnpm docs:mirror-plan`.\n\n';

/** Added under the banner of every research page: its screenshots are not in the repo (Arnav, 21 Nov 2026). */
export const researchNote =
  '> **Screenshots are not in the repo.** Only the written pages of the competitor study are copied; ' +
  "the images they link to stay in Arnav's `master-plan/research/` (internal reference only).\n\n";

/** The Markdown files under `dir`, as sorted paths relative to it with forward slashes. */
function markdownIn(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const rel = prefix + entry.name;
      if (entry.isDirectory()) return markdownIn(join(dir, entry.name), `${rel}/`);
      return entry.isFile() && entry.name.endsWith('.md') ? [rel] : [];
    });
}

/** Every file to mirror, relative to the source: the top-level Markdown first, then each of FOLDERS. */
export function planFiles(source) {
  const top = readdirSync(source, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !PRIVATE_PAGE.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  const nested = FOLDERS.filter((folder) => existsSync(join(source, folder))).flatMap((folder) =>
    markdownIn(join(source, folder), `${folder}/`),
  );
  return [...top, ...nested];
}

function copy(file, out, target, from, log) {
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const path = join(out, ...target.split('/'));
  mkdirSync(dirname(path), { recursive: true });
  const note = target.startsWith('research/') ? researchNote : '';
  writeFileSync(path, banner(from) + note + text);
  log(`mirrored ${from} -> docs/plan/${target}`);
}

/** Copies the plan (and the stabilization plan, when given and present) into `out`. Returns the number of files. */
export function mirrorPlan({ source, out, stabilization, log = console.log }) {
  const files = planFiles(source);
  for (const rel of files) copy(join(source, ...rel.split('/')), out, rel, `master-plan/${rel}`, log);
  if (stabilization && existsSync(stabilization)) {
    copy(stabilization, out, 'stabilization.md', basename(stabilization), log);
    return files.length + 1;
  }
  return files.length;
}

if (process.argv[1]?.endsWith('mirror-plan.mjs')) {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const arg = (name, fallback) => {
    const i = process.argv.indexOf(name);
    return i > -1 ? process.argv[i + 1] : fallback;
  };
  const source = arg('--source', join(repo, '..', 'master-plan'));
  if (!existsSync(source)) {
    console.error(`Source folder not found: ${source}`);
    process.exit(1);
  }
  const count = mirrorPlan({
    source,
    out: join(repo, 'docs', 'plan'),
    stabilization: arg('--stabilization', join(repo, '..', 'STABILIZATION-PLAN.md')),
  });
  console.log(`${count} files mirrored.`);
}
