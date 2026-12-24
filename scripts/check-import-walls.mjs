#!/usr/bin/env node
// Fails (exit 1) if an import wall is crossed. Runs as part of `pnpm lint` and in CI.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkWalls } from '../packages/config/src/walls.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const violations = checkWalls(root);
if (violations.length === 0) {
  console.log(
    "Import walls: clean (two Stripes apart, engine pure, screens never calculate, the AI reads saved runs only, billing never grants access, the server's key only where it is listed).",
  );
  process.exit(0);
}
console.error(`Import walls: ${violations.length} violation(s)`);
for (const v of violations) console.error(`  [${v.rule}] ${v.file}: ${v.detail}`);
process.exit(1);
