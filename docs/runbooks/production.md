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
   - session time-box **12 hours** and inactivity timeout **1 hour** ("How long a sign-in lasts" below);
   - custom SMTP through Resend ([`emails.md`](emails.md)).
4. **Network.** Database → Network restrictions: allow only what needs a direct connection (CI's migration job connects through Supabase's API with an access token, not a raw database port).
5. **Keys.** Copy the project ref, URL, publishable key and secret key into the password manager. They go into Vercel's production environment and the GitHub `production` environment only. **Never** into `..\.secrets\local.env`, a `.env.local`, a chat or a doc. Local code never talks to production.
6. **Require two-step sign-in.** After the migrations have run, and before the first person is invited, turn the switch on ("Two-step sign-in" below).
7. **Check.** Run Supabase's security advisor on the empty project. Expect the same deliberate notes as staging ([`supabase.md`](supabase.md), cloud migration log).

## The app on Vercel (security sprint SEC1.C)

| Vercel                    | Production                                                                 | The demo (staging)                           |
| ------------------------- | -------------------------------------------------------------------------- | -------------------------------------------- |
| Team                      | A **StratiqAI team** owned by the company, separate from personal teams    | Any, while it holds only synthetic companies |
| Projects                  | `stratiqai-app` (root `apps/app`), later `stratiqai-web` (root `apps/web`) | The demo project                             |
| `STRATIQ_ENV`             | `production`                                                               | `staging`                                    |
| Supabase keys             | `StratiqAI-prod` only                                                      | `StratiqAI` (staging)                        |
| Stripe, Intuit, Anthropic | Production keys (live Stripe data platform, Intuit production)             | Test and sandbox keys                        |
| Functions region          | `pdx1` (Oregon), beside the database                                       | `pdx1`                                       |

- Production keys go into the **Production** environment of the production projects only. **Preview** deployments of those projects get staging keys (or none), never production's. A preview built from a pull request must never reach real books.
- With `STRATIQ_ENV=production` the app **refuses to start** if its Supabase address is staging's project or a local one, if `APP_URL` is local, if the Stripe practice sandbox key is set, or if the local mail catcher is set (`apps/app/src/env.ts`, tested). A mixed-up key stops the deploy instead of reaching real data.
- The demo deploy (synthetic companies only) runs as `STRATIQ_ENV=staging` on staging's keys. That's allowed by the security roadmap: no real customer data before the release gate.
- Deploying stays Arnav's call. Nothing here deploys anything.

## Migrations

Production gets the same `supabase/migrations/` as staging, in the same order, applied only by CI. Nobody runs SQL in production's dashboard, except the statements named under "Two-step sign-in" below, the numbered steps of [`delete-a-company.md`](delete-a-company.md) and the emergency steps of [`incidents.md`](incidents.md). The job and its approval step: [`production-migrations.md`](production-migrations.md).

## Two-step sign-in

Every migrated database starts with the requirement **off** ([ADR-0109](../decisions/ADR-0109-two-step-required.md)). Turn it on in the SQL editor, after the app version that knows it (SEC3.B) is deployed and the migration `two_step_every_role` has run ([ADR-0115](../decisions/ADR-0115-two-step-for-every-role.md)):

```sql
update private.security_settings set two_step_required = true;
```

Everyone in a company, whatever their role, and our staff: whoever has no phone set up is then taken to the set-up page on their next click. Before turning it on, count them, and look for logins that several people share: each person needs their own login, because a login has one phone. If something goes wrong, set it back to `false`: it takes effect at once. People who already set up a phone are still asked for their code either way. Besides this statement, production allows only two runbooks' SQL outside CI's migrations: a team member's lost phone ([`lost-phone.md`](lost-phone.md)) and deleting a company ([`delete-a-company.md`](delete-a-company.md)).

## How long a sign-in lasts

In the Supabase dashboard, **Authentication → Sessions**: time-box **12 hours**, inactivity timeout **1 hour** ([ADR-0110](../decisions/ADR-0110-how-long-a-sign-in-lasts.md)). They need the Pro plan. The app keeps the same limits itself; these hold even for someone who goes around the app.

## Backups and restore

- Pro keeps a daily backup for 7 days. That meets the proposed recovery point of 24 hours.
- Point-in-time restore is a paid add-on. Add it when a customer contract needs a recovery point under a day.
- A restore is drilled before launch and then every quarter: [`restore.md`](restore.md).

## Who may touch it

Only named people, each with MFA, listed in Arnav's private access register. Removing someone from the organisation is the first step when they leave.
