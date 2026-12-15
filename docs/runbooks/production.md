# Production: the database and its keys

**Status (15 Dec 2026): prepared, not carried out.** Production holds real founders' books. No real customer data is connected until the security release gate is signed. Until then the cloud project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`) stays what it is today: staging.

Decision: [ADR-0105](../decisions/ADR-0105-production-database.md). The wider launch list: [`production-checklist.md`](production-checklist.md).

## What production is

| Piece           | Production                                                                | Staging (today)                               |
| --------------- | ------------------------------------------------------------------------- | --------------------------------------------- |
| Supabase        | New project `StratiqAI-prod`, **Pro plan**, in the company's organisation | `StratiqAI` (`ozwccwjbsytxbxsdtzmx`), free    |
| Region          | West US (Oregon), `us-west-2`, beside staging and Vercel's `pdx1`         | `us-west-2`                                   |
| Backups         | Daily, kept 7 days (Pro). Recovery point 24 hours, recovery time 8 hours  | None (free plan)                              |
| Migrations      | Applied only by CI (see "Migrations" below)                               | Through the Supabase connector, on Arnav's OK |
| Keys            | Only in Vercel's production environment and in the GitHub environment     | `..\.secrets\local.env` and `.env.local`      |
| Who can sign in | Named people only, each with MFA                                          | Arnav                                         |
| Data            | Real companies, after the release gate                                    | Practice Co, Sandbox Co, synthetic companies  |

## Create it (a person does this, once)

These steps need a payment and an account, so a person does them, never Claude.

1. **Organisation.** In Supabase, create (or open) the company organisation, owned by `info@stratiqai.ai` (ADR-0033's recommendation). Upgrade it to **Pro**. Turn on "Require MFA" for the organisation's members.
2. **Project.** New project `StratiqAI-prod`, region **West US (Oregon)**, Postgres 17. Generate a long database password and keep it only in the password manager.
3. **Auth settings** (Authentication in the dashboard), the same as staging's ([`supabase.md`](supabase.md), "Cloud auth settings"), plus:
   - sign-ups **off**;
   - site URL and redirect URLs on the production domain only (never `localhost`);
   - **leaked-password protection on**;
   - TOTP MFA enroll and verify on;
   - session time-box and inactivity timeout (security sprint SEC3 sets the values);
   - custom SMTP through Resend ([`emails.md`](emails.md)).
4. **Network.** Database → Network restrictions: allow only what needs a direct connection (CI's migration job connects through Supabase's API with an access token, not a raw database port).
5. **Keys.** Copy the project ref, URL, publishable key and secret key into the password manager. They go into Vercel's production environment and the GitHub `production` environment only. **Never** into `..\.secrets\local.env`, a `.env.local`, a chat or a doc. Local code never talks to production.
6. **Check.** Run Supabase's security advisor on the empty project. Expect the same deliberate notes as staging ([`supabase.md`](supabase.md), cloud migration log).

## Migrations

Production gets the same `supabase/migrations/` as staging, in the same order, applied only by CI. Nobody runs SQL in production's dashboard. The job and its approval step: [`production-migrations.md`](production-migrations.md).

## Backups and restore

- Pro keeps a daily backup for 7 days. That meets the proposed recovery point of 24 hours.
- Point-in-time restore is a paid add-on. Add it when a customer contract needs a recovery point under a day.
- A restore is drilled before launch and then every quarter (security sprint SEC1.G).

## Who may touch it

Only named people, each with MFA, listed in Arnav's private access register. Removing someone from the organisation is the first step when they leave.
