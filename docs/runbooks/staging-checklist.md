# Staging checklist (S15) · prepared, not carried out

**Status: prepared on 19–20 Nov 2026. Nothing here has been done. No deploys, domains or cloud accounts were touched during the overnight run.** Each step names who does it.

Staging means the full product running in the cloud with staging keys, the practice company syncing nightly, and the owner's test passed.

## Before starting

- [ ] S14 hardening is merged and its "Done when" list is demoed.
- [ ] DEC-19 is settled: which organisation owns Supabase, Vercel, Stripe, Intuit and the domain (owner).
- [ ] Every provisional ADR that affects hosting is confirmed by Arnav: DEC-06 (Inngest), DEC-07 (Vault), DEC-12 (Resend), DEC-13 (PostHog), DEC-14 (Sentry), DEC-17 (domains).

## S15.1 · Staging environment

| Step                        | Who            | How                                                                                                                                                                                                                                                                                                |
| --------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase staging project    | Owner or Arnav | Today the project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`, us-west-2) in Arnav's org plays staging and already holds every migration. If DEC-19 moves staging to the company organisation: create a new project in us-west-2, Postgres 17, then apply every file in `supabase/migrations/` in order    |
| Supabase auth settings      | Arnav          | Dashboard: sign-ups off; Site URL = the staging app URL; redirect URLs for `/auth/callback`, `/auth/confirm`, `/set-password`, `/reset-password`; password rule 10+ characters with letters and digits; custom SMTP = Resend                                                                       |
| Vercel projects             | Arnav          | Two projects from this repo: `apps/app` and `apps/web`. Root directory per app, framework Next.js, install command `pnpm install --frozen-lockfile`, functions region `pdx1` (next to us-west-2)                                                                                                   |
| Environment variables       | Arnav          | One set per environment, from `.env.example`. Staging keys only. `APP_URL` and `WEB_URL` set to the staging URLs. Never reuse a local or production key                                                                                                                                            |
| Migrations by CI            | Main session   | Add a workflow job that runs `supabase db push` against staging on merge to `main`, using a database password stored as a GitHub secret. Never by hand                                                                                                                                             |
| Job runner                  | Arnav          | Inngest cloud account, one environment for staging. Set `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` in Vercel; register `https://<staging-app>/api/inngest`                                                                                                                                      |
| Email                       | Owner (DNS)    | Resend account, verify the sending domain (SPF, DKIM, DMARC records), set `RESEND_API_KEY` and `EMAIL_FROM`                                                                                                                                                                                        |
| Webhooks                    | Arnav          | Billing Stripe account: endpoint `https://<staging-app>/api/webhooks/billing`. Platform Stripe account (Connect): endpoint `https://<staging-app>/api/webhooks/stripe-data` for connected-account events. Intuit app: webhook URL and verifier token. Each signing secret goes to its own variable |
| Error monitoring, analytics | Arnav          | Sentry project and PostHog project; set `SENTRY_DSN` and `NEXT_PUBLIC_POSTHOG_KEY`                                                                                                                                                                                                                 |
| Deploy and rollback runbook | Main session   | Write `docs/runbooks/deploy.md` from what was actually done                                                                                                                                                                                                                                        |

## S15.2 · Practice company on staging

- [ ] Connect the QuickBooks sandbox through the real one-click flow (needs the Intuit app).
- [ ] Connect the Stripe sandbox through the real one-click flow (needs the Stripe platform account).
- [ ] Nightly syncs and engine runs for one week with no manual fix. Evidence: the sync log.
- [ ] Staging results match the answer key 100%, to the cent.

## S15.3 · Back-test and the owner's test

- [ ] Back-test as of 6 months ago on staging data; report accepted.
- [ ] Owner's test session: his questions, his checks, his signed answer key. Result: sign-off or a fix list.
- [ ] Fix list closed and re-tested.

## S15.4 · Feedback

- [ ] In-app feedback widget (screenshot, note, page, run ID) reaching the admin console.
- [ ] Performance and cost check: page speed, AI cost per answer, job durations, against the budgets.

## What must exist first (none of it exists today)

1. Intuit developer app and sandbox company.
2. Stripe platform account with Connect on.
3. StratiqAI billing Stripe account.
4. Anthropic API key.
5. Resend account and DNS access.
6. Vercel team, Inngest cloud account, Sentry and PostHog projects.
