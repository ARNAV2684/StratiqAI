#!/usr/bin/env node
// Secret scanner for the pre-commit hook (S1.4.4). Blocks a commit that adds something shaped like a key.
// It scans only the lines being added. gitleaks also runs here when it is installed, and always in CI.
import { execSync, spawnSync } from 'node:child_process';

export const RULES = [
  ['Stripe secret or restricted key', /\b[sr]k_(test|live)_[0-9a-zA-Z]{16,}\b/],
  ['Stripe webhook signing secret', /\bwhsec_[0-9a-zA-Z]{24,}\b/],
  ['Anthropic API key', /\bsk-ant-[0-9a-zA-Z_-]{20,}\b/],
  ['OpenAI-style API key', /\bsk-(proj-)?[0-9a-zA-Z_-]{32,}\b/],
  ['Supabase secret key', /\bsb_secret_[0-9a-zA-Z_-]{20,}\b/],
  [
    'JWT (for example a Supabase service-role key)',
    /\beyJ[0-9a-zA-Z_-]{10,}\.eyJ[0-9a-zA-Z_-]{20,}\.[0-9a-zA-Z_-]{20,}\b/,
  ],
  ['Resend API key', /\bre_[0-9a-zA-Z]{8,}_[0-9a-zA-Z]{16,}\b/],
  ['GitHub token', /\b(ghp|gho|ghu|ghs|ghr|github_pat)_[0-9a-zA-Z_]{30,}\b/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  [
    'Intuit or OAuth client secret assignment',
    /\b(INTUIT_CLIENT_SECRET|CLIENT_SECRET)\s*[=:]\s*["']?[0-9a-zA-Z]{24,}/,
  ],
];
const LOCAL_ONLY = /\bwhsec_local_[0-9a-f]+\b/; // generated per machine for local webhook tests; still never committed

/** Returns the findings in a unified diff: [{file, line, rule}]. Only added lines count. */
export function scanDiff(diff) {
  const findings = [];
  let file = '';
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line.replace(/^\+\+\+ (b\/)?/, '');
      continue;
    }
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    for (const [rule, re] of RULES) {
      if (re.test(line) || LOCAL_ONLY.test(line)) {
        findings.push({
          file,
          rule: re.test(line) ? rule : 'Local webhook secret',
          line: line.slice(1, 80).replace(/[0-9a-zA-Z_-]{12,}/g, '***'),
        });
        break;
      }
    }
  }
  return findings;
}

if (process.argv[1]?.endsWith('secret-scan.mjs')) {
  const diff = execSync('git diff --cached --unified=0 --no-color', {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  const envFiles = execSync('git diff --cached --name-only', { encoding: 'utf8' })
    .split('\n')
    .filter((f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example'));
  const findings = scanDiff(diff);
  for (const f of envFiles) findings.push({ file: f, rule: 'An .env file is staged', line: '' });
  if (findings.length) {
    console.error('\nCommit blocked: this looks like a secret.\n');
    for (const f of findings) console.error(`  ${f.file}: ${f.rule}${f.line ? `  →  ${f.line}` : ''}`);
    console.error(
      '\nRemove it, keep real keys in ..\\.secrets\\local.env, and commit again. Never use --no-verify.\n',
    );
    process.exit(1);
  }
  // Belt and braces: run gitleaks too when it is on this machine.
  const has = spawnSync('gitleaks', ['version'], { stdio: 'ignore', shell: true }).status === 0;
  if (has) {
    const r = spawnSync('gitleaks', ['git', '--pre-commit', '--staged', '--redact', '--no-banner'], {
      stdio: 'inherit',
      shell: true,
    });
    if (r.status !== 0) process.exit(1);
  }
}
