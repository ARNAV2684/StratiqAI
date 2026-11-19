# Supabase: local stack, migrations and the cloud project

## Local stack (Docker)

| Service                   | Port  | Notes                                                      |
| ------------------------- | ----- | ---------------------------------------------------------- |
| API (REST, Auth, Storage) | 54321 | `http://127.0.0.1:54321`                                   |
| Postgres                  | 54322 | `postgresql://postgres:postgres@127.0.0.1:54322/postgres`  |
| Studio                    | 54323 | Table browser at `http://127.0.0.1:54323`                  |
| Mail catcher (Mailpit)    | 54324 | Every auth and app email lands at `http://127.0.0.1:54324` |
| Shadow database           | 54320 | Used only by `supabase db diff`                            |

Analytics, Edge Functions, the S3 protocol and vector buckets are switched off in `supabase/config.toml` to keep the stack small.

Commands (from the repo root):

| Command                          | What it does                                                               |
| -------------------------------- | -------------------------------------------------------------------------- |
| `pnpm db:start` / `pnpm db:stop` | Start or stop the local stack                                              |
| `pnpm db:reset`                  | Drop the local database, re-apply every migration, run `supabase/seed.sql` |
| `pnpm db:types`                  | Regenerate `packages/db/src/database.types.ts`                             |
| `pnpm db:check-rls`              | Fail if any `public` table lacks row-level security                        |
| `pnpm test:rls`                  | Run the pgTAP tests in `supabase/tests/database/`                          |
| `pnpm db:status`                 | Show URLs and the local keys                                               |

The local keys are Supabase's public defaults, the same on every machine. They still stay out of git: `pnpm setup:env` copies them into `.env.local`.

## Auth settings (local)

Set in `supabase/config.toml`:

- **Sign-ups are off.** StratiqAI is invite-only (L5).
- Site URL `http://localhost:3000`; redirect URLs for `/auth/callback`, `/auth/confirm`, `/set-password`, `/reset-password`.
- Passwords: at least 10 characters, letters and digits.
- TOTP two-factor can be enrolled.
- Invite and reset links work once and for 24 hours (`otp_expiry = 86400`).
- The invite and reset emails use our templates in `supabase/templates/`. Their links go to the app's `/auth/confirm` page. After changing a template or `config.toml`, restart the stack: `pnpm db:stop` then `pnpm db:start`.

## Conventions

- Tables live in `public` with a prefix per area: none for accounts, `billing_`, `raw_`, `qb_`, `stripe_`, `engine_`, `ai_`. The plan's "billing schema" is the `billing_` prefix (ADR-0100, accepted by Arnav 19 Nov); one exposed schema keeps the cloud API settings untouched.
- Helper functions that bypass RLS live in the `private` schema, which the API does not expose.
- **RLS is on by default.** An event trigger switches it on for every new `public` table, and `pnpm db:check-rls` proves it.
- Money is stored in cents (`bigint`). Deletes on data tables are marked with `deleted_at`.

## Migrations: local first, then cloud

1. Write `supabase/migrations/<timestamp>_<name>.sql`.
2. `pnpm db:reset`, `pnpm db:check-rls`, `pnpm test:rls`, `pnpm db:types`.
3. Apply the same SQL to the cloud project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`) with the Supabase connector's `apply_migration`, using the same name.
4. **Rename the local file to the version the cloud stamped** (`list_migrations` shows it), so the repo and the cloud have the same history, version for version. The connector always stamps the time it ran, so the local file's first number changes once. Then run `pnpm db:reset` again.
5. Run the connector's `get_advisors` (security and performance) and fix what it flags.

No table is ever made by hand in the dashboard. Since stabilization ST3 (19 Nov 2026), local and cloud match **by version and by name**. Before that, the overnight run compared by name only, and the cloud was two migrations behind.

### Cloud migration log

| Version          | Migration                     | Applied to cloud  | Security advisors after it                                                                                     |
| ---------------- | ----------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `20261118203522` | `extensions_and_conventions`  | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014329` | `companies`                   | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014343` | `profiles_and_memberships`    | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014351` | `staff`                       | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014401` | `leads`                       | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014412` | `invites`                     | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014441` | `access_helpers_and_policies` | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014509` | `audit_log`                   | 19 Nov 2026       | Clean                                                                                                          |
| `20261119014527` | `break_glass_access`          | 19 Nov 2026       | 2 warnings: `open_break_glass` and `close_break_glass` callable by signed-in people (fixed by `advisor_fixes`) |
| `20261119131815` | `accept_invites`              | 19 Nov 2026 (ST3) |                                                                                                                |
| `20261119132728` | `advisor_fixes`               | 19 Nov 2026 (ST3) | The 2 warnings are gone                                                                                        |
| `20261119132754` | `st3_security_fixes`          | 19 Nov 2026 (ST3) | Clean                                                                                                          |
| `20261119132811` | `convert_lead`                | 19 Nov 2026 (ST3) | Database: clean. One auth warning, `auth_otp_long_expiry` (see below)                                          |

Performance advisors: 14 "unused index" notes, which is expected on an empty staging database. Nothing to fix.

## Cloud auth settings (dashboard steps for Arnav)

The connector can't change auth settings. In the Supabase dashboard for project `StratiqAI`:

1. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up". **Done by Arnav, 19 Nov 2026 (ST0.7).**
2. Authentication → URL Configuration → Site URL `http://localhost:3000`, plus the redirect URLs `/auth/callback`, `/auth/confirm`, `/set-password` and `/reset-password` on `http://localhost:3000`. **Done by Arnav, 19 Nov 2026 (ST0.7, ST3).**
3. Authentication → Sign In / Providers → Email → minimum password length 10, letters and digits; email OTP / link expiry 86400 seconds. **Done by Arnav, 19 Nov 2026 (ST3).**
   - The security advisor warns that an expiry over an hour is long (`auth_otp_long_expiry`). The 24-hour link is deliberate (ADR-0060 point 4): a founder may open the invite the next day. Shortening it means more "ask for a new link".
4. **Blocked until Resend is connected (block S3.5.2).** Authentication → Emails → Templates: paste `supabase/templates/invite.html` (subject "You're invited to StratiqAI") and `recovery.html` (subject "Reset your StratiqAI password"). On 19 Nov the project had no Templates tab, which looks like Supabase keeping template editing for projects with their own email provider (custom SMTP). Not yet confirmed in Supabase's docs.

Invites are tested locally: the cloud project's built-in email only reaches team members.
