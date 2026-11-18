# Access register

Every service V1 uses: who owns it, who has access, and **where its secret lives (never the secret itself)**. Updated 19 Nov 2026.

Status key: **Ready** (in hand and working) · **Local only** (no account needed yet) · **Missing** (someone must create it) · **Reference** (read-only, never touched).

| Service | Used for | Status | Owner | Who has access | Where the secret lives | To unblock |
|---|---|---|---|---|---|---|
| GitHub `ARNAV2684/StratiqAI` (private) | Code and docs | Ready | Arnav (personal account; handover per DEC-19) | Arnav | Git Credential Manager; `gh` keyring (scopes: repo, workflow, read:org, gist) | Project board needs `gh auth refresh -s project` |
| GitHub `Stratiq-AI/stratiqai-app` | Old vendor's proof of concept | Reference | Old vendor / owner | Arnav (read) | n/a | Never written to (S0.2.1) |
| Supabase cloud `StratiqAI` (`ozwccwjbsytxbxsdtzmx`, us-west-2, free plan) | Staging database: migrations and seed data | Ready (migrations through the connector) | Arnav's org `ARNAV2684` (company org later, DEC-19) | Arnav; Claude through the Supabase connector | `SUPABASE_CLOUD_SECRET_KEY` in `..\.secrets\local.env` (**empty**) | Dashboard → Project Settings → API Keys → secret key, to run the local app against cloud |
| Supabase cloud "Data Science" | Nothing to do with StratiqAI | Reference | Arnav | Arnav | n/a | Never touched |
| Supabase local (Docker) | Development and all tests | Local only | n/a | Anyone with the repo | Default local keys printed by `supabase status`; copied into `.env.local` by `pnpm setup:env` | n/a |
| Stripe sandbox "StratiqAI test Account" | Plays the practice founder's own Stripe (**read-only**) | Ready | Arnav | Arnav | `STRIPE_DATA_SANDBOX_KEY` in `..\.secrets\local.env` (set) | Better: replace with a restricted read-only key |
| Stripe platform account (Connect) | One-click Stripe (DEC-08) | **Missing** | Company (owner) | n/a | `STRIPE_CONNECT_CLIENT_ID`, `STRIPE_PLATFORM_SECRET_KEY` (**empty**) | See [spike S0.5.1](../decisions/spikes/S0.5.1-stripe-one-click.md) |
| Stripe billing account | StratiqAI charging its clients (DEC-09) | **Missing** | Company (owner) | n/a | `STRIPE_BILLING_SECRET_KEY`, `STRIPE_BILLING_PUBLISHABLE_KEY`, `STRIPE_BILLING_WEBHOOK_SECRET` (**empty**) | Create a second Stripe test account used only for billing. Until then: stripe-mock and fixtures |
| Intuit developer app + sandbox company | QuickBooks connector | **Missing** | Company (owner), company email | n/a | `INTUIT_CLIENT_ID`, `INTUIT_CLIENT_SECRET` (**empty**) | See [spikes S0.5.2 and S0.5.4](../decisions/spikes/S0.5.2-and-S0.5.4-quickbooks.md) |
| Intuit production app review | Real QuickBooks companies | **Missing** (long lead) | Owner | n/a | n/a | Checklist arrives with S7.6.3 and S14 |
| Anthropic API | AI CFO answers and background extraction | **Missing** | Company account | n/a | `ANTHROPIC_API_KEY` (**empty**) | console.anthropic.com → API keys. Until then: a scripted stand-in model |
| Inngest | Background jobs | Local only (dev server on 8288) | n/a | n/a | None locally. Cloud keys only at staging | Account at S15 |
| Resend | Email | **Missing** (adapter built, off) | Company | n/a | `RESEND_API_KEY` (empty) | Account + sending domain at S15. Local mail goes to the mail catcher on 54324 |
| Vercel | Hosting | Not used yet | Arnav has access | Arnav | n/a | Team and projects at S15 |
| Sentry | Error monitoring | **Missing** (adapter off) | Company | n/a | `SENTRY_DSN` (empty) | Later |
| PostHog | Product analytics | **Missing** (adapter off) | Company | n/a | `NEXT_PUBLIC_POSTHOG_KEY` (empty) | Later |
| Domain stratiqai.ai, Framer site | Main website today | Reference | Owner | Owner | n/a | DNS and Framer access needed for W3 (DEC-17) |

## Rules

- Real keys live in `C:\Users\arnav\Downloads\StratiqAI\.secrets\local.env`, outside the repo. The repo's `.env.local` is a gitignored copy.
- Local, staging and production never share keys.
- Billing keys and data keys are never the same key. The app refuses to start if they are.
- A key that reaches a commit, a log or a chat is rotated the same day.
