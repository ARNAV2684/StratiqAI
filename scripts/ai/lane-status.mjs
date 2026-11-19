#!/usr/bin/env node
// Adds rows to the AI lane's status page (docs/sprints/lanes/ai.md).
//   node scripts/ai/lane-status.mjs rows.json
// rows.json: { "section": "S11" | "S12", "rows": [["S11.2.1 · Models", "Done", "where"]], "decisions": ["…"] }
// Kept as a script so a status update is one small data file instead of a hand-edited table.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'sprints', 'lanes', 'ai.md');
const input = JSON.parse(readFileSync(process.argv[2], 'utf8'));
let text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

const DECISIONS = '## Decisions taken';
const S12 = '## S12 · Memory that compounds';
if (input.section === 'S12' && !text.includes(S12)) {
  text = text.replace(DECISIONS, `${S12}\n\n| Block | State | Where |\n| --- | --- | --- |\n\n${DECISIONS}`);
}
const marker = input.section === 'S12' ? DECISIONS : text.includes(S12) ? S12 : DECISIONS;
const rows = (input.rows ?? []).map((r) => `| ${r.join(' | ')} |`).join('\n');
if (rows) text = text.replace(`\n\n${marker}`, `\n${rows}\n\n${marker}`);

for (const d of input.decisions ?? []) {
  const n = (text.match(/^\d+\. /gm) ?? []).length + 1;
  text = text.replace('\n\n## How to demo', `\n${n}. ${d}\n\n## How to demo`);
}
writeFileSync(file, text);
console.log(`Updated ${file}`);
