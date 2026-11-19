#!/usr/bin/env node
// Copies the versioned system prompt (Markdown) into a TypeScript module, so the app's bundler can
// import it without reading a file at run time. Run after editing the prompt:
//   node scripts/ai/sync-prompt.mjs
// A unit test fails if the two drift apart.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'packages', 'ai', 'src', 'prompts');
const md = readFileSync(join(dir, 'system.v1.md'), 'utf8').replace(/\r\n/g, '\n');
const out =
  '// GENERATED from system.v1.md by scripts/ai/sync-prompt.mjs. Edit the Markdown, then run the script.\n' +
  `export const SYSTEM_PROMPT_V1 = ${JSON.stringify(md)};\n`;
writeFileSync(join(dir, 'system.v1.generated.ts'), out);
console.log('Wrote packages/ai/src/prompts/system.v1.generated.ts');
