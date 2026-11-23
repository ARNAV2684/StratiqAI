#!/usr/bin/env node
// `pnpm dev`: starts the product's code locally with one command (S1.3.5).
//   1. .env.local, if it's missing
//   2. the client app (3000), the website (3001) and the Inngest dev server (8288)
// The database is the cloud Supabase project StratiqAI, not Docker (Arnav, 19 Nov 2026).
// Ctrl+C stops the three dev servers.
import { spawn, execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });
const quiet = (cmd) => {
  try {
    execSync(cmd, { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

if (!existsSync(join(root, '.env.local')) || process.argv.includes('--refresh-env'))
  sh('node scripts/setup-env.mjs');

// Hand the root .env.local to every child process.
const fileEnv = Object.fromEntries(
  readFileSync(join(root, '.env.local'), 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const childEnv = { ...fileEnv, ...process.env, FORCE_COLOR: '1' };
delete childEnv.DEBUG;

const procs = [
  { name: 'app', color: 36, cmd: 'pnpm --filter @stratiq/app dev' },
  { name: 'web', color: 35, cmd: 'pnpm --filter @stratiq/web dev' },
  {
    name: 'jobs',
    color: 33,
    cmd: 'pnpm exec inngest-cli dev --no-discovery -u http://localhost:3000/api/inngest --port 8288',
  },
];

const children = procs.map((p) => {
  const child = spawn(p.cmd, { cwd: root, shell: true, env: childEnv });
  const tag = `\x1b[${p.color}m[${p.name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) out.write(tag + line + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    if (!stopping) console.log(`${tag}exited with code ${code}`);
  });
  return child;
});

// Resend sends for real once its key is in .env.local (S3.5); otherwise emails print to the log.
const resendOn = Boolean(String(fileEnv.RESEND_API_KEY ?? '').trim());
const emailLine = resendOn
  ? `sent through Resend from ${fileEnv.EMAIL_FROM || 'the default sender'}`
  : 'not sent: each email is printed in the [app] log';

console.log(`
[dev] App       http://localhost:3000      Health  http://localhost:3000/health
[dev] Website   http://localhost:3001
[dev] Jobs      http://localhost:8288      (Inngest dev server)
[dev] Email     ${emailLine}
[dev] Database  the cloud project StratiqAI (supabase.com/dashboard)
`);

let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    if (process.platform === 'win32') quiet(`taskkill /pid ${c.pid} /T /F`);
    else c.kill('SIGTERM');
  }
  setTimeout(() => process.exit(0), 500);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
