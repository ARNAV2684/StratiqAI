#!/usr/bin/env node
// Copies each versioned system prompt (Markdown) into a TypeScript module, so the app's bundler can
// import it without reading a file at run time. Run after adding or editing a prompt version:
//   node scripts/ai/sync-prompt.mjs
// A unit test fails if a Markdown file and its module drift apart.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'packages', 'ai', 'src', 'prompts');
for (const name of readdirSync(dir).filter((f) => /^system\.v\d+\.md$/.test(f))) {
  const version = name.match(/^system\.v(\d+)\.md$/)[1];
  const md = readFileSync(join(dir, name), 'utf8').replace(/\r\n/g, '\n');
  const out =
    `// GENERATED from ${name} by scripts/ai/sync-prompt.mjs. Edit the Markdown, then run the script.\n` +
    `export const SYSTEM_PROMPT_V${version} = ${JSON.stringify(md)};\n`;
  writeFileSync(join(dir, `system.v${version}.generated.ts`), out);
  console.log(`Wrote packages/ai/src/prompts/system.v${version}.generated.ts`);
}
