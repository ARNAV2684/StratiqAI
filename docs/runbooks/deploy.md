# Deploy: the app on Vercel

How the client app (`apps/app`) reaches the cloud. Written from what was actually done on 18 Dec 2026 (Arnav: "deploy our code from github to beta.stratiqai.ai").

## Where it runs

|                     | Beta (today)                                             | Production (later)                                |
| ------------------- | -------------------------------------------------------- | ------------------------------------------------- |
| Vercel team         | StratiqAI (`stratiq-ai`, Pro)                            | the same team                                     |
| Vercel project      | `stratiqai-platform`                                     | its own project                                   |
| Address             | `https://beta.stratiqai.ai`                              | to be chosen by Arnav                             |
| `STRATIQ_ENV`       | `staging`                                                | `production`                                      |
| Database            | the staging project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`) | `StratiqAI-prod` ([production.md](production.md)) |
| QuickBooks / Stripe | Intuit sandbox, Stripe practice sandbox                  | production keys, behind their switches            |
| Who uses it         | the team, for testing and for registering callbacks      | clients                                           |

**Beta never holds a client's real books.** It runs on the staging database. Client links go to production only (Arnav, 17 Dec 2026).

## How a deploy happens

- The project is connected to `ARNAV2684/StratiqAI`. A push to `main` deploys beta; every pull request gets its own preview link (Vercel login needed).
- Project settings: root directory `apps/app`, framework Next.js, Node 22 (as `.nvmrc`), default install and build, `ENABLE_EXPERIMENTAL_COREPACK=1` so Vercel uses the exact pnpm in `package.json`.
- Region: `pdx1` (next to the database in us-west-2), set in `apps/app/vercel.json`.
- Security headers (HSTS, no framing, no MIME sniffing, referrer and permissions policies) come from `apps/app/next.config.ts`.

## Its settings (environment variables)

Values are pushed from `..\.secrets\local.env` and the main checkout's `.env.local` by a script that never prints a value. The script runs on Arnav's laptop; no value is in this repo.

- **Production and Preview:** the staging Supabase keys, Claude, ElevenLabs, Intuit development keys, the Stripe practice sandbox and Stripe App settings, Resend, `LEADS_FORWARD_SECRET`, a fresh `OAUTH_STATE_SECRET` made for the cloud, `STRATIQ_ENV=staging`, `APP_URL=https://beta.stratiqai.ai`, `WEB_URL=https://www.stratiqai.ai`, `NOVA_LIVE_MODEL=1` and `NOVA_PRACTICE_VOICE=1` (as the 6 Dec demo plan; the tour's voice has its own monthly cap).
- **Never pushed:** `INNGEST_DEV`, `INNGEST_DEV_URL`, `MAILPIT_URL`, `SUPABASE_DB_URL`, and the made-up local webhook secrets (`STRIPE_DATA_WEBHOOK_SECRET`, `STRIPE_BILLING_WEBHOOK_SECRET`). The real ones come from each provider when its webhook is registered.

## Still needed before beta works end to end

1. **Inngest Cloud.** Create the account (or add the Inngest integration from the Vercel Marketplace), then set `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` and sync `https://beta.stratiqai.ai/api/inngest`. Until then `/api/health` says "degraded" and no sync or nightly run starts.
2. **Supabase Auth → URL Configuration** (project `StratiqAI`): add `https://beta.stratiqai.ai/**` to the redirect URLs, so invite and password emails lead back to beta.
3. **Intuit (development keys):** add `https://beta.stratiqai.ai/api/connect/quickbooks/callback` to the redirect URIs. Webhook: `https://beta.stratiqai.ai/api/webhooks/quickbooks`, then set `INTUIT_WEBHOOK_VERIFIER_TOKEN`. `pnpm qb:intuit-settings https://beta.stratiqai.ai https://www.stratiqai.ai` prints every address.
4. **Stripe App:** add `https://beta.stratiqai.ai/api/connect/stripe/callback` to `allowed_redirect_uris` in a new app version (after #509 merges). The data webhook `https://beta.stratiqai.ai/api/webhooks/stripe-data` gives `STRIPE_DATA_WEBHOOK_SECRET`.
5. **Email:** verify `stratiqai.ai` in Resend, then set `EMAIL_FROM`, `TEAM_INBOX` and `SECURITY_ALERTS_TO` ([`alerts.md`](alerts.md)). Until then emails go to the server log only.

## Checking a deploy

- `https://beta.stratiqai.ai/api/ping` answers.
- `https://beta.stratiqai.ai/api/health` says `ok` (or `degraded` until Inngest is connected; it lists nothing outside localhost).
- `https://beta.stratiqai.ai/sign-in` and the sample tour `https://beta.stratiqai.ai/design/app/command` load.
- `curl -sI https://beta.stratiqai.ai` shows the security headers.

## Rolling back

Vercel → `stratiqai-platform` → Deployments → the last good one → "Promote to Production" (or `vercel rollback`). A rollback never touches the database: a migration is undone only by a new migration ([supabase.md](supabase.md)).
