#!/usr/bin/env node
// Prints the local health table (same data as http://localhost:3000/health). Usage: pnpm health [--wait]
const url = `${process.env.APP_URL ?? 'http://localhost:3000'}/api/health`;
const wait = process.argv.includes('--wait');
let res;
for (let i = 0; i < (wait ? 45 : 1); i++) {
  try {
    res = await fetch(url);
    break;
  } catch {
    if (wait) await new Promise((r) => setTimeout(r, 2000));
  }
}
if (!res) {
  console.error(`Health: the app is not answering at ${url}. Is \`pnpm dev\` running?`);
  process.exit(2);
}
const body = await res.json();
for (const s of body.services) console.log(`  ${s.state.toUpperCase().padEnd(5)} ${s.name}: ${s.detail}`);
console.log(`Health: ${body.status}`);
process.exit(body.status === 'ok' ? 0 : 1);
