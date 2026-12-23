// The files that may use the server's own database key (security sprint SEC4.B), which skips row-level
// security. The import walls (`walls.mjs`, rule 7) fail on any other file, and on one listed here that no
// longer uses it. Adding a line is a decision to review, not a formality: first try the person's own client
// (`createClient` from `@/lib/supabase/server`), then `companyAdminClient`.
//
// `key: 'guarded'` · works for a signed-in person in their company, so it may only use `companyAdminClient`
//                    (`apps/app/src/lib/auth/company-access.ts`), which checks the company and the role first.
// `key: 'open'`    · there is no such person to check (a job, a webhook, a signed-out visitor), or the file
//                    makes its own check (our staff, an invite). `why` says which.
// `namesSecret`    · a guarded file that also passes the key's value on, and why.

/** @type {Record<string, { key: 'guarded' | 'open', why: string, namesSecret?: string }>} */
export const SERVER_KEY_FILES = {
  // ----- where the key becomes a client
  'apps/app/src/env.ts': { key: 'open', why: 'reads the setting' },
  'apps/app/src/lib/supabase/admin.ts': { key: 'open', why: 'makes the app’s client' },
  'apps/app/src/lib/auth/company-access.ts': { key: 'open', why: 'the guard itself' },
  'packages/db/src/server-client.ts': { key: 'open', why: 'makes the jobs’ client' },
  'packages/db/src/connectors/index.ts': { key: 'open', why: 'passes the jobs’ client on' },
  'packages/jobs/src/stripe-data/deps.ts': { key: 'open', why: 'makes the jobs’ client from the settings' },

  // ----- a signed-in person, in their company
  'apps/app/src/app/api/connect/quickbooks/callback/route.ts': {
    key: 'guarded',
    why: 'saves the connection',
  },
  'apps/app/src/app/api/connect/stripe/callback/route.ts': { key: 'guarded', why: 'saves the connection' },
  'apps/app/src/app/api/connections/quickbooks/disconnect/route.ts': {
    key: 'guarded',
    why: 'ends the connection',
  },
  'apps/app/src/app/api/connections/stripe/disconnect/route.ts': {
    key: 'guarded',
    why: 'ends the connection',
  },
  'apps/app/src/lib/onboarding/progress.ts': { key: 'guarded', why: 'saves onboarding and the company' },
  'apps/app/src/app/api/nova/ask/route.ts': {
    key: 'guarded',
    why: 'saves the chat, for the person',
    namesSecret: 'the fingerprint function in Supabase asks for it',
  },
  'apps/app/src/lib/nova/chats-deps.ts': { key: 'guarded', why: 'deletes and brings back a chat' },
  'apps/app/src/lib/nova/feedback-deps.ts': { key: 'guarded', why: 'saves a thumb' },
  'apps/app/src/lib/memory/server.ts': { key: 'guarded', why: 'changes memories' },
  'apps/app/src/app/api/what-if/save/route.ts': { key: 'guarded', why: 'saves a what-if and its run' },

  // ----- joining, leaving and the audit log: the person isn't in the company yet, or any more
  'apps/app/src/lib/audit.ts': { key: 'open', why: 'only the server writes the audit log' },
  'apps/app/src/lib/auth/actions.ts': {
    key: 'open',
    why: 'joins a new login by its invite; finds a signed-out person’s invite',
  },
  'apps/app/src/lib/invites/accept.ts': {
    key: 'open',
    why: 'joins the signed-in person by their own invites',
  },
  'apps/app/src/lib/invites/waiting.ts': { key: 'open', why: 'reads the signed-in person’s own invites' },
  'apps/app/src/lib/invites/welcome.ts': {
    key: 'open',
    why: 'reads the new person’s first company for their email',
  },
  'apps/app/src/lib/invites/send.ts': { key: 'open', why: 'creates a login; checks its sender itself' },
  'apps/app/src/app/(app)/settings/team/actions.ts': {
    key: 'open',
    why: 'ends the sign-ins of an advisor the database removed',
  },

  // ----- our own staff (`requireStaff`)
  'apps/app/src/app/admin/(console)/actions.ts': {
    key: 'open',
    why: 'clients, leads and invites, for staff',
  },
  'apps/app/src/app/admin/(console)/nova-review/page.tsx': {
    key: 'open',
    why: 'counts for Nova’s review, for staff',
  },

  // ----- nobody is signed in
  'apps/app/src/app/api/leads/route.ts': { key: 'open', why: 'the website’s form' },
  'apps/app/src/app/api/webhooks/quickbooks/route.ts': { key: 'open', why: 'a signed notice from Intuit' },
  'apps/app/src/app/api/webhooks/stripe-data/route.ts': { key: 'open', why: 'a signed notice from Stripe' },

  // ----- jobs
  'packages/jobs/src/functions/quickbooks.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/functions/stripe-data.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/functions/engine.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/functions/checks.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/functions/morning.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/functions/books-ready.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/functions/security-alerts.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/memory/function.ts': { key: 'open', why: 'job' },
  'packages/jobs/src/alerts/supabase.ts': {
    key: 'open',
    why: 'job: compares the hashed mark of a failed sign-in',
  },
  'packages/jobs/src/quickbooks/deps.ts': {
    key: 'open',
    why: 'signs the connect link',
  },

  // ----- run by hand
  'packages/jobs/scripts/sandbox-sync.ts': { key: 'open', why: 'script' },
  'packages/jobs/scripts/quickbooks-live-check.ts': { key: 'open', why: 'script' },
  'packages/jobs/scripts/quickbooks-sandbox-check.ts': { key: 'open', why: 'script' },
  'scripts/fixtures/load-practice-company.mjs': { key: 'open', why: 'script' },
  'scripts/setup-env.mjs': { key: 'open', why: 'script: writes .env.local' },
  'apps/app/src/redesign/freeze-run.capture.ts': { key: 'open', why: 'script: reads a test company' },
};
