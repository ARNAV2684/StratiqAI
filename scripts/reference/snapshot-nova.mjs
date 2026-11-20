#!/usr/bin/env node
// S2.2.1: copies Arnav's Nova frontend into reference/nova/ as a read-only snapshot, so every session
// can read it from the repo. The original folder (..\stratiqai-frontend\) is only read, never changed.
// It copies the code, the configs and the written docs. It leaves out what is big or not needed to
// port the look: node_modules, the build output, the demo video, public/ (Nova's recorded voice
// lines) and the docs' screenshots and images. Those stay in the original folder.
// Re-running it replaces the snapshot with the original's current state and rewrites MANIFEST.md.
// Usage: node scripts/reference/snapshot-nova.mjs [--source <folder>]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Top-level files copied as they are. */
export const ROOT_FILES = [
  'README.md',
  'package.json',
  'index.html',
  'vite.config.ts',
  'tailwind.config.js',
  'postcss.config.js',
  'tsconfig.json',
];
/** Folders copied whole (every file). */
export const CODE_DIRS = ['src'];
/** Folders whose Markdown only is copied. */
export const DOC_DIRS = ['docs'];
/** Never copied, with the reason shown in the manifest. */
export const LEFT_OUT = [
  ['node_modules/', 'installed packages'],
  ['dist/', 'build output'],
  ['demo-video/', 'the YC demo video project (about 100 MB)'],
  ['public/', "Nova's recorded voice lines and static files (about 7 MB); voice waits on DEC-15 (S2.8.7)"],
  ['docs/ (all but Markdown)', 'screenshots, and the mascot options as HTML and SVG (about 940 files, 11 MB); S2.1.2 reads them in the original'],
  ['package-lock.json', 'npm lock file; the port uses the repo’s pnpm versions'],
];

function filesUnder(dir, rel = '') {
  return readdirSync(join(dir, rel), { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => {
      const r = rel ? `${rel}/${e.name}` : e.name;
      return e.isDirectory() ? filesUnder(dir, r) : e.isFile() ? [r] : [];
    });
}

/** The files to copy, relative to the source, with forward slashes. */
export function snapshotFiles(source) {
  const top = ROOT_FILES.filter((f) => existsSync(join(source, f)));
  const code = CODE_DIRS.filter((d) => existsSync(join(source, d))).flatMap((d) =>
    filesUnder(source, d),
  );
  const docs = DOC_DIRS.filter((d) => existsSync(join(source, d)))
    .flatMap((d) => filesUnder(source, d))
    .filter((f) => f.endsWith('.md'));
  return [...top, ...code, ...docs];
}

export function snapshot({ source, out, log = console.log }) {
  const files = snapshotFiles(source);
  rmSync(out, { recursive: true, force: true });
  const rows = [];
  for (const rel of files) {
    const bytes = readFileSync(join(source, ...rel.split('/')));
    const target = join(out, ...rel.split('/'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    const sha = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    rows.push(`| \`${rel}\` | ${bytes.length} | \`${sha}\` |`);
  }
  const newest = files
    .map((f) => statSync(join(source, ...f.split('/'))).mtime)
    .reduce((a, b) => (a > b ? a : b));
  writeFileSync(
    join(out, 'MANIFEST.md'),
    [
      '# Nova snapshot: manifest',
      '',
      '**Read-only. Do not edit anything in `reference/nova/`.** It is a copy of Arnav’s Nova frontend',
      '(`..\\stratiqai-frontend\\`, built by him for the YC demo, 31 Oct to 2 Nov 2026), taken by',
      '`node scripts/reference/snapshot-nova.mjs` (S2.2.1). The original stays the source of truth.',
      'Nova’s maths (`src/engine/`) and sample numbers (`src/data/`) are here to read, never to port:',
      'screens read only from a saved run (lesson E18, `docs/engine/saved-run-contract.md`).',
      '',
      `Newest file in the original when copied: ${newest.toISOString().slice(0, 10)}. Files: ${files.length}.`,
      '',
      '## Left out',
      '',
      '| What | Why |',
      '|---|---|',
      ...LEFT_OUT.map(([what, why]) => `| \`${what}\` | ${why} |`),
      '',
      '## Files',
      '',
      '| File | Bytes | SHA-256 (first 12) |',
      '|---|---|---|',
      ...rows,
      '',
    ].join('\n'),
  );
  log(`Nova snapshot: ${files.length} files copied to reference/nova/`);
  return files.length;
}

if (process.argv[1]?.endsWith('snapshot-nova.mjs')) {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const i = process.argv.indexOf('--source');
  const source = i > -1 ? process.argv[i + 1] : join(repo, '..', 'stratiqai-frontend');
  if (!existsSync(join(source, 'src'))) {
    console.error(`Nova not found at ${source}`);
    process.exit(1);
  }
  snapshot({ source, out: join(repo, 'reference', 'nova') });
}
