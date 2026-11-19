# Accounts lane (S3, S4)

The live status of the accounts lane in the overnight run of 19–20 Nov 2026. The main session owns `PROGRESS.md`; this page is the lane's own record.

## Pull requests (merge in this order)

| Chunk | Title                               | Status        |
| ----- | ----------------------------------- | ------------- |
| S3.1  | Data model for people and companies | Merged (#308) |
| S3.2  | Sign-in flows                       | Open (#364)   |
| S3.3  | Lead capture                        | Open          |

## Blocks done

- S3.1.1 to S3.1.7: tables, helpers, policies, audit log.
- S3.4.6: break-glass access (table, functions, policy helper, tests). The admin screen for it arrives with S3.4.
- S3.2.1 to S3.2.6: server-side sessions, the invite flow, set password, sign in and out, forgot and reset password, route guards, invite teammates from Settings.
- S3.3.1 to S3.3.4: `POST /api/leads`, the two lead emails, the contract page.
- Advisor findings on S3.1 fixed in `20261119011100_advisor_fixes.sql`.

## Blocks blocked

None yet.

## Decisions

- React Email works cleanly with React 19, so the templates use it (no fallback needed).
- [ADR-0060](../../decisions/ADR-0060-auth-links-and-sessions.md): how sign-in, invite links and sessions work. Provisional.

## Migrations (apply to the cloud in this order, by name)

1. `20261119010000_companies.sql` (applied 20 Nov)
2. `20261119010100_profiles_and_memberships.sql` (applied 20 Nov)
3. `20261119010200_staff.sql` (applied 20 Nov)
4. `20261119010300_leads.sql` (applied 20 Nov)
5. `20261119010400_invites.sql` (applied 20 Nov)
6. `20261119010500_access_helpers_and_policies.sql` (applied 20 Nov)
7. `20261119010600_audit_log.sql` (applied 20 Nov)
8. `20261119010700_break_glass_access.sql` (applied 20 Nov)
9. `20261119011000_accept_invites.sql`
10. `20261119011100_advisor_fixes.sql`

`supabase/seed.sql` is local and CI only. It is never applied to the cloud.

Local stack note: `supabase/config.toml` changed in S3.2 (link lifetime, email templates). After pulling, restart the stack once: `pnpm db:stop`, `pnpm db:start`, `pnpm db:reset`.

## How to demo

Test logins: [`docs/runbooks/local-logins.md`](../../runbooks/local-logins.md). Emails: `http://127.0.0.1:54324`.

### S3.2 · Sign-in flows

1. `pnpm dev`, then open `http://localhost:3000/home`. You are sent to **Sign in**.
2. Sign in as the Practice Co founder. You land on **Home**. Open `/admin`: you are sent back to Home.
3. **Settings → Team → Invite a teammate**: enter any address, choose Viewer, **Send invite**.
4. Open the mail catcher, open "You're invited to StratiqAI", click **Set your password** (use a private window), press **Continue**, choose a password. You land in Practice Co as a viewer.
5. Open the same email link again and press Continue: "This invite link has run out", with **Ask for a new link**.
6. Sign out, **Forgot your password?**, enter the address, open "Reset your StratiqAI password" in the mail catcher, choose a new password.
7. Open `http://localhost:3000/admin/sign-in` and sign in as the staff admin. The dark bar with the amber **Admin** tag shows you are in the admin console.

### S3.3 · Lead capture

1. With `pnpm dev` running, post a lead (PowerShell):
   `Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/leads -ContentType application/json -Body (@{name="Ada Example";work_email="ada@example.com";company="Example Co";stage="seed";started_at=([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()-5000)} | ConvertTo-Json)`
2. The answer is `ok: True`. In the mail catcher there are two new emails: the alert to the team inbox (with a link to the lead in the admin console) and the thank-you to the lead.
3. Send it again with `website="x"` added: the answer is the same and no email arrives (honeypot).
