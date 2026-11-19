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
4. Run the connector's `get_advisors` (security) and fix what it flags.

No table is ever made by hand in the dashboard. The connector stamps its own version number on a cloud migration, so compare local and cloud by **name**, not by number.

### Cloud migration log

| Migration                     | Applied to cloud | Security advisors                                                                                                        |
| ----------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `extensions_and_conventions`  | 19 Nov 2026      | Clean                                                                                                                    |
| `companies`                   | 19 Nov 2026      | Clean                                                                                                                    |
| `profiles_and_memberships`    | 19 Nov 2026      | Clean                                                                                                                    |
| `staff`                       | 19 Nov 2026      | Clean                                                                                                                    |
| `leads`                       | 19 Nov 2026      | Clean                                                                                                                    |
| `invites`                     | 19 Nov 2026      | Clean                                                                                                                    |
| `access_helpers_and_policies` | 19 Nov 2026      | Clean                                                                                                                    |
| `audit_log`                   | 19 Nov 2026      | Clean                                                                                                                    |
| `break_glass_access`          | 19 Nov 2026      | 2 warnings: `open_break_glass` and `close_break_glass` were callable by signed-in people. Fix pending in `advisor_fixes` |
| `accept_invites`              | Not yet          |                                                                                                                          |
| `advisor_fixes`               | Not yet          | Fixes the 2 warnings above, adds 5 foreign-key indexes, merges 12 overlapping policies                                   |

## Cloud auth settings (dashboard steps for Arnav)

The connector can't change auth settings. In the Supabase dashboard for project `StratiqAI`:

1. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up". **Done by Arnav, 19 Nov 2026 (ST0.7).**
2. Authentication → URL Configuration → Site URL `http://localhost:3000` (**done by Arnav, 19 Nov 2026**); add the redirect URLs listed above (still to do, in ST3).
3. (Still to do, in ST3.) Authentication → Policies (password) → minimum length 10, letters and digits.
4. (Still to do, in ST3.) Authentication → Emails → set the email link lifetime to 86400 seconds, and paste `supabase/templates/invite.html` and `recovery.html` into the "Invite user" and "Reset password" templates.

Invites are tested locally: the cloud project's built-in email only reaches team members.
