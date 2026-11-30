# Supabase: the cloud project, migrations and CI's test stack

**Since 19 Nov 2026 (Arnav):** the database is the cloud project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`). Local means local code. The local stack below runs only in CI, as a throwaway database for the tests; nobody starts it on Arnav's machine.

## CI's test stack (Docker, on GitHub's machines)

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
- The invite and reset emails use our templates in `supabase/templates/`, generated from `packages/email` (`pnpm email:auth-templates`; see [`emails.md`](emails.md)). Their links go to the app's `/auth/confirm` page. After changing a template or `config.toml`, restart the stack: `pnpm db:stop` then `pnpm db:start`.

## Conventions

- Tables live in `public` with a prefix per area: none for accounts, `billing_`, `raw_`, `qb_`, `stripe_`, `engine_`, `ai_`. The plan's "billing schema" is the `billing_` prefix (ADR-0100, accepted by Arnav 19 Nov); one exposed schema keeps the cloud API settings untouched.
- Helper functions that bypass RLS live in the `private` schema, which the API does not expose.
- **RLS is on by default.** An event trigger switches it on for every new `public` table, and `pnpm db:check-rls` proves it.
- Money is stored in cents (`bigint`). Deletes on data tables are marked with `deleted_at`.

## Migrations: CI first, then cloud

1. Write `supabase/migrations/<timestamp>_<name>.sql`, with its pgTAP test in `supabase/tests/database/`.
2. Push the branch. CI builds a throwaway database from every migration and runs `pnpm db:check-rls`, `pnpm test:rls`, the schema lint and the browser tests. Fix until green.
3. Apply the same SQL to the cloud project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`) with the Supabase connector's `apply_migration`, using the same name.
4. **Rename the repo file to the version the cloud stamped** (`list_migrations` shows it), so the repo and the cloud have the same history, version for version. Push; CI runs again.
5. Regenerate the types from the cloud (the connector's `generate_typescript_types`, saved to `packages/db/src/database.types.ts`).
6. Run the connector's `get_advisors` (security and performance) and fix what it flags.

No table is ever made by hand in the dashboard. Since stabilization ST3 (19 Nov 2026), local and cloud match **by version and by name**. Before that, the overnight run compared by name only, and the cloud was two migrations behind.

### Cloud migration log

| Version          | Migration                      | Applied to cloud                                                                 | Security advisors after it                                                                                                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261118203522` | `extensions_and_conventions`   | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014329` | `companies`                    | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014343` | `profiles_and_memberships`     | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014351` | `staff`                        | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014401` | `leads`                        | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014412` | `invites`                      | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014441` | `access_helpers_and_policies`  | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014509` | `audit_log`                    | 19 Nov 2026                                                                      | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119014527` | `break_glass_access`           | 19 Nov 2026                                                                      | 2 warnings: `open_break_glass` and `close_break_glass` callable by signed-in people (fixed by `advisor_fixes`)                                                                                                                                                                                                                                                              |
| `20261119131815` | `accept_invites`               | 19 Nov 2026 (ST3)                                                                |                                                                                                                                                                                                                                                                                                                                                                             |
| `20261119132728` | `advisor_fixes`                | 19 Nov 2026 (ST3)                                                                | The 2 warnings are gone                                                                                                                                                                                                                                                                                                                                                     |
| `20261119132754` | `st3_security_fixes`           | 19 Nov 2026 (ST3)                                                                | Clean                                                                                                                                                                                                                                                                                                                                                                       |
| `20261119132811` | `convert_lead`                 | 19 Nov 2026 (ST3)                                                                | Database: clean. One auth warning, `auth_otp_long_expiry` (see below)                                                                                                                                                                                                                                                                                                       |
| `20261126142429` | `canonical_data`               | 26 Nov 2026 (S5)                                                                 | Database: clean. Auth: `auth_otp_long_expiry` (deliberate) and `auth_leaked_password_protection` (a dashboard setting for Arnav)                                                                                                                                                                                                                                            |
| `20261127013731` | `connector_stores`             | 27 Nov 2026 (S6)                                                                 | Database: two INFO notes, `rls_enabled_no_policy` on `sync_cursors` and `processed_events`: deliberate, they are server-only. Auth: the same two as before                                                                                                                                                                                                                  |
| `20261127192430` | `quickbooks_connections`       | 28 Nov 2026 (S7)                                                                 | Database: one more deliberate INFO note, `rls_enabled_no_policy` on `connector_locks` (server-only). Auth: the same two as before                                                                                                                                                                                                                                           |
| `20261129155229` | `engine_runs`                  | 29 Nov 2026 (S8, Arnav: "Yes, once it passes")                                   | Security: nothing new (the same three server-only INFO notes and two auth warnings). Performance: two INFO `unindexed_foreign_keys` on the new (run_id, company_id) links, fixed by `engine_runs_kept_and_indexed`                                                                                                                                                          |
| `20261129162410` | `engine_runs_kept_and_indexed` | 29 Nov 2026 (S8, Arnav: "Yes, apply it")                                         | Saved runs refuse deletes too (except a company's removal); the (run_id, company_id) indexes. Security: nothing new. Performance: the two notes on the new tables are gone                                                                                                                                                                                                  |
| `20261129201805` | `engine_reads`                 | 30 Nov 2026 (S8 chunk E, Arnav: "Yes, apply it to the cloud once main is green") | The `webhook` trigger and `engine_result_sources_page` (the caller's rights). Security: nothing new. Performance: nothing on the engine tables; the types regenerated from the cloud match the repo's                                                                                                                                                                       |
| `20261130112006` | `assumptions_and_decisions`    | 30 Nov 2026 (S10 chunk B, Arnav: "Yes, apply it to the cloud")                   | The two what-if and decisions tables, their rules and audit, and `custom` in `engine_results` for the forecast's numbers only. Security: nothing new (the same three server-only INFO notes and two auth warnings). Performance: two INFO "unused index" notes on the new, empty `decision_events`; no unindexed foreign keys                                               |
| `20261130154613` | `save_custom_change`           | 30 Nov 2026 (S10 chunk D, Arnav: "Yes, apply it")                                | `save_custom_change` (a what-if's version, its run and the history entry with Nova's prediction, all or nothing) and `private.run_line_prediction`, the server's key only. Security: nothing new (the same three server-only INFO notes and two auth warnings). Performance: nothing from this change (functions only); the types generated from the cloud match the repo's |
| `20261130162519` | `nova_conversations`           | 30 Nov 2026 (S11.5.1, Arnav: "Yes, apply it")                                    | Nova's chats, messages and question costs, the clean-up and spend sum (server's key only). Security: nothing new. Performance: one INFO, the messages' chat link has no exactly covering index (the chat-first index serves it); seven unused-index notes on the empty tables; the cloud's types match the repo's                                                           |

Performance advisors: 14 "unused index" notes, which is expected on an empty staging database. Nothing to fix.

## Cloud auth settings (dashboard steps for Arnav)

The connector can't change auth settings. In the Supabase dashboard for project `StratiqAI`:

1. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up". **Done by Arnav, 19 Nov 2026 (ST0.7).**
2. Authentication → URL Configuration → Site URL `http://localhost:3000`, plus the redirect URLs `/auth/callback`, `/auth/confirm`, `/set-password` and `/reset-password` on `http://localhost:3000`. **Done by Arnav, 19 Nov 2026 (ST0.7, ST3).**
3. Authentication → Sign In / Providers → Email → minimum password length 10, letters and digits; email OTP / link expiry 86400 seconds. **Done by Arnav, 19 Nov 2026 (ST3).**
   - The security advisor warns that an expiry over an hour is long (`auth_otp_long_expiry`). The 24-hour link is deliberate (ADR-0060 point 4): a founder may open the invite the next day. Shortening it means more "ask for a new link".
4. **Auth emails through Resend (S3.5.2):** custom SMTP and the two templates. The step-by-step is in [`emails.md`](emails.md#the-cloud-project-auth-emails-through-resend-s352). The templates are generated from `packages/email` (`pnpm email:auth-templates`).

Invites are tested locally: the cloud project's built-in email only reaches team members.
