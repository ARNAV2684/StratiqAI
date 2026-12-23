#!/usr/bin/env node
// Builds or refreshes .env.local (gitignored) for local development.
//   - Supabase: the cloud project StratiqAI. Its publishable and secret keys come from
//     ..\.secrets\local.env (SUPABASE_CLOUD_PUBLISHABLE_KEY, SUPABASE_CLOUD_SECRET_KEY). Only CI (or --local-stack)
//     reads a Supabase local stack (`supabase status`), its throwaway test database.
//   - Real keys come from ..\.secrets\local.env when that file exists (outside the repo).
//   - Local-only webhook signing secrets are generated once and kept.
// It never prints a value. Run: pnpm setup:env
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env.local');
const secretsFile = process.env.STRATIQ_SECRETS_FILE ?? join(root, '..', '.secrets', 'local.env');

const parse = (file) =>
  existsSync(file)
    ? Object.fromEntries(
        readFileSync(file, 'utf8')
          .split(/\r?\n/)
          .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
          .filter(Boolean)
          .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]),
      )
    : {};

const current = parse(envFile);
const secrets = parse(secretsFile);

// The cloud project StratiqAI (ozwccwjbsytxbxsdtzmx). Its keys live in ..\.secrets\local.env, never in git.
const CLOUD_URL = 'https://ozwccwjbsytxbxsdtzmx.supabase.co';
const useLocalStack = Boolean(process.env.CI) || process.argv.includes('--local-stack');

let status = {};
if (useLocalStack)
  try {
    const out = execSync('pnpm exec supabase status -o json', {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    status = JSON.parse(out.slice(out.indexOf('{')));
  } catch {
    console.warn('Supabase local is not running; keeping the Supabase values already in .env.local.');
  }

const pick = (...values) => values.find((v) => typeof v === 'string' && v.length > 0) ?? '';
const local = (name) => pick(current[name], `whsec_local_${randomBytes(18).toString('hex')}`);

const groups = [
  [
    'App',
    {
      APP_URL: pick(current.APP_URL, 'http://localhost:3000'),
      WEB_URL: pick(current.WEB_URL, 'http://localhost:3001'),
    },
  ],
  useLocalStack
    ? [
        'Supabase local stack (CI only: its throwaway test database)',
        {
          NEXT_PUBLIC_SUPABASE_URL: pick(status.API_URL, current.NEXT_PUBLIC_SUPABASE_URL),
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: pick(
            status.PUBLISHABLE_KEY,
            status.ANON_KEY,
            current.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
          ),
          SUPABASE_SECRET_KEY: pick(status.SECRET_KEY, status.SERVICE_ROLE_KEY, current.SUPABASE_SECRET_KEY),
          SUPABASE_DB_URL: pick(status.DB_URL, current.SUPABASE_DB_URL),
        },
      ]
    : [
        'Supabase cloud project StratiqAI (the secret key comes from ..\\.secrets\\local.env)',
        {
          NEXT_PUBLIC_SUPABASE_URL: CLOUD_URL,
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: pick(secrets.SUPABASE_CLOUD_PUBLISHABLE_KEY),
          SUPABASE_SECRET_KEY: pick(secrets.SUPABASE_CLOUD_SECRET_KEY),
          SUPABASE_DB_URL: pick(secrets.SUPABASE_CLOUD_DB_URL),
        },
      ],
  [
    "Stripe DATA: reading a client's own Stripe. Test mode, read-only. Never a billing key.",
    {
      STRIPE_DATA_SANDBOX_KEY: pick(secrets.STRIPE_DATA_SANDBOX_KEY, current.STRIPE_DATA_SANDBOX_KEY),
      STRIPE_DATA_WEBHOOK_SECRET: local('STRIPE_DATA_WEBHOOK_SECRET'),
      STRIPE_CONNECT_CLIENT_ID: pick(secrets.STRIPE_CONNECT_CLIENT_ID, current.STRIPE_CONNECT_CLIENT_ID),
      STRIPE_PLATFORM_SECRET_KEY: pick(
        secrets.STRIPE_PLATFORM_SECRET_KEY,
        current.STRIPE_PLATFORM_SECRET_KEY,
      ),
    },
  ],
  [
    'Stripe one-click through the StratiqAI Stripe App (ADR-0103). Live only with STRIPE_APP_ALLOW_LIVE=true.',
    Object.fromEntries(
      [
        'STRIPE_APP_ENABLED',
        'STRIPE_APP_MODE',
        'STRIPE_APP_AUTHORIZE_URL',
        'STRIPE_APP_CLIENT_ID_SANDBOX',
        'STRIPE_APP_CLIENT_ID_TEST',
        'STRIPE_APP_SANDBOX_KEY',
        'STRIPE_APP_TEST_KEY',
        'STRIPE_APP_ALLOW_LIVE',
        'STRIPE_APP_CLIENT_ID_LIVE',
        'STRIPE_APP_LIVE_KEY',
      ].map((name) => [name, pick(secrets[name], current[name])]),
    ),
  ],
  [
    'Stripe BILLING: StratiqAI charging its clients. Its own Stripe account. Never a data key.',
    {
      STRIPE_BILLING_SECRET_KEY: pick(secrets.STRIPE_BILLING_SECRET_KEY, current.STRIPE_BILLING_SECRET_KEY),
      STRIPE_BILLING_PUBLISHABLE_KEY: pick(
        secrets.STRIPE_BILLING_PUBLISHABLE_KEY,
        current.STRIPE_BILLING_PUBLISHABLE_KEY,
      ),
      STRIPE_BILLING_WEBHOOK_SECRET: local('STRIPE_BILLING_WEBHOOK_SECRET'),
      STRIPE_BILLING_API_BASE: pick(current.STRIPE_BILLING_API_BASE),
    },
  ],
  [
    'QuickBooks (Intuit developer app: development keys, then production keys behind a switch, ADR-0108)',
    {
      INTUIT_CLIENT_ID: pick(secrets.INTUIT_CLIENT_ID, current.INTUIT_CLIENT_ID),
      INTUIT_CLIENT_SECRET: pick(secrets.INTUIT_CLIENT_SECRET, current.INTUIT_CLIENT_SECRET),
      INTUIT_WEBHOOK_VERIFIER_TOKEN: pick(
        secrets.INTUIT_WEBHOOK_VERIFIER_TOKEN,
        current.INTUIT_WEBHOOK_VERIFIER_TOKEN,
      ),
      INTUIT_ALLOW_PRODUCTION: pick(secrets.INTUIT_ALLOW_PRODUCTION, current.INTUIT_ALLOW_PRODUCTION),
      INTUIT_ENVIRONMENT: pick(secrets.INTUIT_ENVIRONMENT, current.INTUIT_ENVIRONMENT),
      INTUIT_PROD_CLIENT_ID: pick(secrets.INTUIT_PROD_CLIENT_ID, current.INTUIT_PROD_CLIENT_ID),
      INTUIT_PROD_CLIENT_SECRET: pick(secrets.INTUIT_PROD_CLIENT_SECRET, current.INTUIT_PROD_CLIENT_SECRET),
      INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN: pick(
        secrets.INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN,
        current.INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN,
      ),
    },
  ],
  ['AI', { ANTHROPIC_API_KEY: pick(secrets.ANTHROPIC_API_KEY, current.ANTHROPIC_API_KEY) }],
  [
    "Nova's voice",
    {
      ELEVENLABS_API_KEY: pick(secrets.ELEVENLABS_API_KEY, current.ELEVENLABS_API_KEY),
      ELEVENLABS_VOICE_ID: pick(secrets.ELEVENLABS_VOICE_ID, current.ELEVENLABS_VOICE_ID),
    },
  ],
  [
    'Email (no RESEND_API_KEY: emails go to the mail catcher in CI, to the server log locally)',
    {
      RESEND_API_KEY: pick(secrets.RESEND_API_KEY, current.RESEND_API_KEY),
      EMAIL_FROM: pick(current.EMAIL_FROM, 'StratiqAI <hello@stratiqai.local>'),
      TEAM_INBOX: pick(current.TEAM_INBOX, 'team@stratiqai.local'),
      LEADS_FORWARD_SECRET: pick(
        current.LEADS_FORWARD_SECRET,
        `lfs_local_${randomBytes(24).toString('hex')}`,
      ),
      MAILPIT_URL: useLocalStack
        ? pick(status.MAILPIT_URL, status.INBUCKET_URL, current.MAILPIT_URL, 'http://127.0.0.1:54324')
        : '',
    },
  ],
  [
    'Jobs, monitoring, analytics',
    {
      INNGEST_DEV: '1',
      INNGEST_DEV_URL: pick(current.INNGEST_DEV_URL, 'http://127.0.0.1:8288'),
      SENTRY_DSN: pick(secrets.SENTRY_DSN, current.SENTRY_DSN),
      NEXT_PUBLIC_POSTHOG_KEY: pick(secrets.NEXT_PUBLIC_POSTHOG_KEY, current.NEXT_PUBLIC_POSTHOG_KEY),
    },
  ],
];

const known = new Set(groups.flatMap(([, vars]) => Object.keys(vars)));
const retired = new Set(['SUPABASE_CLOUD_SECRET_KEY', 'SUPABASE_CLOUD_PUBLISHABLE_KEY']);
const extras = Object.entries(current).filter(([k]) => !known.has(k) && !retired.has(k));
let text = '# Local secrets and settings. Gitignored. Written by `pnpm setup:env`; safe to re-run.\n';
for (const [title, vars] of groups) {
  text += `\n# --- ${title} ---\n`;
  for (const [k, v] of Object.entries(vars)) text += `${k}=${v}\n`;
}
if (extras.length) {
  text += '\n# --- Other (kept as found) ---\n';
  for (const [k, v] of extras) text += `${k}=${v}\n`;
}
writeFileSync(envFile, text);

const all = Object.fromEntries(groups.flatMap(([, vars]) => Object.entries(vars)));
const set = Object.keys(all).filter((k) => all[k]);
const empty = Object.keys(all).filter((k) => !all[k]);
console.log(
  `.env.local written. Set: ${set.length}. Empty (adapter stays off): ${empty.join(', ') || 'none'}.`,
);
if (!useLocalStack && (!all.SUPABASE_SECRET_KEY || !all.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY))
  console.warn(
    "The app needs the cloud project's keys: add SUPABASE_CLOUD_PUBLISHABLE_KEY and SUPABASE_CLOUD_SECRET_KEY (Supabase → StratiqAI → Project Settings → API Keys) to ..\\.secrets\\local.env, then run `pnpm setup:env` again.",
  );
