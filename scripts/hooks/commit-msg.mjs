#!/usr/bin/env node
// Commit message check (S1.4.5). A message must start with a block or sprint ID
// ("S1.2.3: add RLS check script", "W2.1: …", "S4: sprint log") or a Conventional Commits type
// ("fix: …", "docs(plan): …"). Merge and revert commits pass.
import { readFileSync } from 'node:fs';

export const PATTERN =
  /^(?:(?:[SW]\d+(?:\.\d+){0,2})|(?:(?:feat|fix|docs|chore|test|refactor|perf|ci|build|style)(?:\([a-z0-9._/-]+\))?!?)): \S.{2,}/;

export function isValidMessage(message) {
  const first = message.split('\n')[0].trim();
  if (/^(Merge|Revert) /.test(first)) return true;
  return PATTERN.test(first) && first.length <= 100;
}

if (process.argv[1]?.endsWith('commit-msg.mjs') && process.argv[2]) {
  const message = readFileSync(process.argv[2], 'utf8');
  if (!isValidMessage(message)) {
    console.error(`
Commit message refused: "${message.split('\n')[0]}"

Start with the block ID, or a Conventional Commits type, then a colon and a short summary (max 100 characters):
  S1.2.3: add RLS check script
  W2.1.4: build the pricing page
  fix: handle an empty ledger month
`);
    process.exit(1);
  }
}
