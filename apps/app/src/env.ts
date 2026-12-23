import { z } from 'zod';

/**
 * Environment for the client app, validated once at startup (S1.3.4).
 * A missing required variable stops the app and is named in the error.
 * Optional keys may be empty: their adapter then does nothing (see `docs/runbooks/access.md`).
 */
const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined));
const required = (name: string) => z.string({ error: `${name} is missing` }).min(1, `${name} is missing`);

/** The staging project (`StratiqAI`). Production must never point at it (security sprint SEC1.C, ADR-0105). */
export const STAGING_SUPABASE_REF = 'ozwccwjbsytxbxsdtzmx';

const isLocalUrl = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(url);

export const envSchema = z
  .object({
    // Which environment this is: local (the default), staging (the demo and the cloud project StratiqAI)
    // or production (real books, its own Supabase project and keys; docs/runbooks/production.md).
    STRATIQ_ENV: optional
      .refine((v) => v === undefined || v === 'local' || v === 'staging' || v === 'production', {
        message: 'STRATIQ_ENV must be empty, "local", "staging" or "production"',
      })
      .transform(
        (v): 'local' | 'staging' | 'production' => (v as 'staging' | 'production' | undefined) ?? 'local',
      ),
    // --- App ---
    APP_URL: z.string().url().default('http://localhost:3000'),
    WEB_URL: z.string().url().default('http://localhost:3001'),
    // --- Supabase (required) ---
    NEXT_PUBLIC_SUPABASE_URL: required('NEXT_PUBLIC_SUPABASE_URL').url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: required('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    SUPABASE_SECRET_KEY: required('SUPABASE_SECRET_KEY'),
    // --- Stripe DATA: reading a client's own Stripe (never billing) ---
    STRIPE_DATA_SANDBOX_KEY: optional,
    STRIPE_DATA_WEBHOOK_SECRET: optional,
    STRIPE_CONNECT_CLIENT_ID: optional,
    STRIPE_PLATFORM_SECRET_KEY: optional,
    // One-click through the StratiqAI Stripe App (ADR-0103). Sandbox or test mode only in V1.
    STRIPE_APP_ENABLED: optional,
    STRIPE_APP_MODE: optional,
    STRIPE_APP_AUTHORIZE_URL: optional,
    STRIPE_APP_CLIENT_ID_SANDBOX: optional,
    STRIPE_APP_CLIENT_ID_TEST: optional,
    STRIPE_APP_SANDBOX_KEY: optional,
    STRIPE_APP_TEST_KEY: optional,
    // Live mode, off unless "true" (Arnav, 17 Dec 2026: test the live connection before production).
    STRIPE_APP_ALLOW_LIVE: optional,
    STRIPE_APP_CLIENT_ID_LIVE: optional,
    STRIPE_APP_LIVE_KEY: optional,
    // --- Stripe BILLING: StratiqAI charging its clients (never data) ---
    STRIPE_BILLING_SECRET_KEY: optional,
    STRIPE_BILLING_PUBLISHABLE_KEY: optional,
    STRIPE_BILLING_WEBHOOK_SECRET: optional,
    STRIPE_BILLING_API_BASE: optional,
    // --- QuickBooks (ADR-0108) ---
    // The Intuit app's development keys: Intuit's sandbox companies only.
    INTUIT_CLIENT_ID: optional,
    INTUIT_CLIENT_SECRET: optional,
    INTUIT_WEBHOOK_VERIFIER_TOKEN: optional,
    // Its production keys: real QuickBooks companies, read only while INTUIT_ALLOW_PRODUCTION is "true"
    // (Arnav, 17 Dec 2026: test the live connection before production).
    INTUIT_ALLOW_PRODUCTION: optional,
    INTUIT_PROD_CLIENT_ID: optional,
    INTUIT_PROD_CLIENT_SECRET: optional,
    INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN: optional,
    // Where "Connect to QuickBooks" goes: empty means the sandbox, "production" a real company.
    INTUIT_ENVIRONMENT: optional.refine((v) => v === undefined || v === 'sandbox' || v === 'production', {
      message: 'INTUIT_ENVIRONMENT must be empty, "sandbox" or "production"',
    }),
    // --- AI ---
    ANTHROPIC_API_KEY: optional,
    // Nova's chat (S11.4.1) uses real Claude only when this is "1" AND the key is set; otherwise the free
    // scripted stand-in answers. Two switches, so a key copied into .env.local never spends by accident.
    NOVA_LIVE_MODEL: optional,
    // The practice tour (the sample company) on real Claude too (polish item 13, Arnav 4 Dec 2026): only
    // when this is "1" as well. Its own key (with a monthly limit in Anthropic's console) when set, else
    // ANTHROPIC_API_KEY; the stand-in answers once the month's tour spend reaches the cap (default $25).
    NOVA_PRACTICE_LIVE: optional,
    NOVA_PRACTICE_ANTHROPIC_API_KEY: optional,
    NOVA_PRACTICE_MONTHLY_USD: optional,
    // Nova's memory fingerprints (the gte-small step, ADR-0025): "gte-small" uses the project's own `fingerprint`
    // Edge Function and keeps the fingerprints it makes; empty or "stand-in" keeps the free stand-in, which keeps
    // nothing. Turned on only after the function is deployed (Arnav's yes).
    NOVA_FINGERPRINTER: optional
      .refine((v) => v === undefined || v === 'stand-in' || v === 'gte-small', {
        message: 'NOVA_FINGERPRINTER must be empty, "stand-in" or "gte-small"',
      })
      .transform((v): 'stand-in' | 'gte-small' => (v === 'gte-small' ? 'gte-small' : 'stand-in')),
    // Nova's voice (S2.8.7): ElevenLabs, server only. Empty: Nova stays silent (never the browser's voice; 5 Dec 2026).
    ELEVENLABS_API_KEY: optional,
    ELEVENLABS_VOICE_ID: optional,
    // The sample-company tour (no sign-in) on the ElevenLabs voice too (polish, Arnav 5 Dec 2026): only when this
    // is "1", and until the month's tour characters reach the cap (default 50,000); then silent.
    NOVA_PRACTICE_VOICE: optional,
    NOVA_PRACTICE_VOICE_MONTHLY_CHARS: optional,
    // --- Email ---
    RESEND_API_KEY: optional,
    EMAIL_FROM: z.string().default('StratiqAI <hello@stratiqai.local>'),
    TEAM_INBOX: z.string().default('team@stratiqai.local'),
    // Shared with the website: signs the visitor's address on lead forms (docs/api/leads.md).
    LEADS_FORWARD_SECRET: optional,
    // Only CI's throwaway database has a mail catcher. Empty: the app's emails print to the server log.
    MAILPIT_URL: optional,
    // --- Jobs, monitoring, analytics ---
    INNGEST_DEV_URL: z.string().url().default('http://127.0.0.1:8288'),
    // Inngest Cloud (staging and production): the SDK reads these itself; listed here so /api/health can say
    // whether jobs can run.
    INNGEST_EVENT_KEY: optional,
    INNGEST_SIGNING_KEY: optional,
    SENTRY_DSN: optional,
    NEXT_PUBLIC_POSTHOG_KEY: optional,
  })
  .superRefine((env, ctx) => {
    // QuickBooks (ADR-0108): connecting real companies by default needs the switch and the keys.
    if (env.INTUIT_ENVIRONMENT === 'production') {
      if (env.INTUIT_ALLOW_PRODUCTION !== 'true')
        ctx.addIssue({
          code: 'custom',
          path: ['INTUIT_ENVIRONMENT'],
          message: 'is "production" but INTUIT_ALLOW_PRODUCTION is not "true"',
        });
      if (!env.INTUIT_PROD_CLIENT_ID || !env.INTUIT_PROD_CLIENT_SECRET)
        ctx.addIssue({
          code: 'custom',
          path: ['INTUIT_ENVIRONMENT'],
          message: 'is "production" but INTUIT_PROD_CLIENT_ID or INTUIT_PROD_CLIENT_SECRET is empty',
        });
    }
    if (env.INTUIT_PROD_CLIENT_ID && env.INTUIT_PROD_CLIENT_ID === env.INTUIT_CLIENT_ID)
      ctx.addIssue({
        code: 'custom',
        path: ['INTUIT_PROD_CLIENT_ID'],
        message: 'is the same as INTUIT_CLIENT_ID; the production keys are a separate pair on the Intuit app',
      });
    // Production keeps its own keys (security sprint SEC1.C): never staging's database, a local address,
    // the Stripe practice sandbox or the local mail catcher.
    if (env.STRATIQ_ENV === 'production') {
      const refuse = (path: string, message: string) =>
        ctx.addIssue({ code: 'custom', path: [path], message });
      if (env.NEXT_PUBLIC_SUPABASE_URL.includes(STAGING_SUPABASE_REF))
        refuse('NEXT_PUBLIC_SUPABASE_URL', 'points at the staging database; production has its own project');
      if (isLocalUrl(env.NEXT_PUBLIC_SUPABASE_URL))
        refuse('NEXT_PUBLIC_SUPABASE_URL', 'is a local address; production uses its own Supabase project');
      if (isLocalUrl(env.APP_URL)) refuse('APP_URL', 'is a local address; production uses its own domain');
      if (env.STRIPE_DATA_SANDBOX_KEY)
        refuse('STRIPE_DATA_SANDBOX_KEY', 'is the practice sandbox; it never runs in production');
      if (env.MAILPIT_URL)
        refuse('MAILPIT_URL', 'is the local mail catcher; production sends through Resend');
    }
    // The two Stripes never mix (S4.4.1): a billing key can never also be a data key.
    const billing = [env.STRIPE_BILLING_SECRET_KEY, env.STRIPE_BILLING_WEBHOOK_SECRET].filter(Boolean);
    const data = [
      env.STRIPE_DATA_SANDBOX_KEY,
      env.STRIPE_PLATFORM_SECRET_KEY,
      env.STRIPE_APP_SANDBOX_KEY,
      env.STRIPE_APP_TEST_KEY,
      env.STRIPE_APP_LIVE_KEY,
      env.STRIPE_DATA_WEBHOOK_SECRET,
    ].filter(Boolean);
    if (billing.some((b) => data.includes(b))) {
      ctx.addIssue({
        code: 'custom',
        path: ['STRIPE_BILLING_SECRET_KEY'],
        message:
          'a STRIPE_BILLING_* value is the same as a STRIPE_DATA_* value; billing and data must use different Stripe accounts and keys',
      });
    }
    for (const [name, value] of [
      ['STRIPE_DATA_SANDBOX_KEY', env.STRIPE_DATA_SANDBOX_KEY],
      ['STRIPE_PLATFORM_SECRET_KEY', env.STRIPE_PLATFORM_SECRET_KEY],
      ['STRIPE_APP_SANDBOX_KEY', env.STRIPE_APP_SANDBOX_KEY],
      ['STRIPE_APP_TEST_KEY', env.STRIPE_APP_TEST_KEY],
      ['STRIPE_BILLING_SECRET_KEY', env.STRIPE_BILLING_SECRET_KEY],
    ] as const) {
      // STRIPE_APP_LIVE_KEY isn't listed: it is the one live key, used only while STRIPE_APP_ALLOW_LIVE=true.
      if (value && /^(sk|rk)_live_/.test(value) && env.APP_URL.includes('localhost')) {
        ctx.addIssue({
          code: 'custom',
          path: [name],
          message: `${name} is a live key; local development only uses test keys`,
        });
      }
    }
    if (env.STRIPE_APP_LIVE_KEY && env.STRIPE_APP_ALLOW_LIVE !== 'true') {
      ctx.addIssue({
        code: 'custom',
        path: ['STRIPE_APP_LIVE_KEY'],
        message:
          'STRIPE_APP_LIVE_KEY is set but live Stripe is off; set STRIPE_APP_ALLOW_LIVE=true or remove the key',
      });
    }
    if (env.STRIPE_APP_LIVE_KEY && !/^(sk|rk)_live_/.test(env.STRIPE_APP_LIVE_KEY)) {
      ctx.addIssue({
        code: 'custom',
        path: ['STRIPE_APP_LIVE_KEY'],
        message: 'STRIPE_APP_LIVE_KEY must be a live key (sk_live_ or rk_live_)',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Parse and validate. Throws one error that names every problem. */
export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) return result.data;
  const lines = result.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`);
  throw new Error(
    `StratiqAI can't start: the environment is not valid.\n${lines.join('\n')}\nSee .env.example, then run \`pnpm setup:env\`.`,
  );
}

let cached: Env | undefined;
/** The validated environment. Server-side only. */
export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
