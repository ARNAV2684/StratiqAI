# PROGRESS · live tracker

**If you have lost your place or your context was compacted: read this file, then the current sprint in [`../plan/`](../plan/README.md), then continue from "Next step".**

Updated after every block. Times are IST.

## Now

- **Lanes in flight (each in its own worktree; rules in [`../plan/lanes.md`](../plan/lanes.md)):** website (W1, W2) · design (S2) · engine (S5.1, S5.3, S5.4, S5.5, S8) · accounts (S3, S4; owns the local database) · connectors (S6, S7 library parts).
- **Next step:** review and merge each lane's chunk PRs as they arrive. Only one lane at a time may migrate or reset the local database.

## Finished

| Item   | What                                                | PR                                       |
| ------ | --------------------------------------------------- | ---------------------------------------- |
| **S1** | Skeleton that runs: six chunks. Log: [S1.md](S1.md) | #100, #101, #102, #103, #104, #105, #114 |
| **S0** | Home base: all six chunks. Log: [S0.md](S0.md)      | #2, #23, #73, #93, #97, #98, #99         |

## Blocked

| Block                          | What is missing                                          | Who unblocks it                                   |
| ------------------------------ | -------------------------------------------------------- | ------------------------------------------------- |
| S0.1.6 (Project board only)    | The `gh` login lacks the `project` scope                 | Arnav: `gh auth refresh -h github.com -s project` |
| S0.2.2, S0.5.1 (live half)     | Separate Stripe platform account with Connect on         | Arnav or the owner                                |
| S0.2.3                         | StratiqAI billing Stripe test account                    | Arnav or the owner                                |
| S0.2.4, S0.2.5, S0.5.2, S0.5.4 | Intuit developer app, sandbox company, production review | Owner                                             |
| S0.3.3                         | Owner call on Fri 20 Nov                                 | Arnav                                             |

## Provisional decisions (Arnav to confirm)

Listed in [`../decisions/README.md`](../decisions/README.md). Each provisional ADR is marked "Provisional: decided autonomously 19–20 Nov; Arnav to confirm."

## Plan changes and surprises

- 19 Nov: an earlier session had already pushed the first commit to `main` and left the docs skeleton uncommitted on `s0-1-repo-home`. This run continued from it.
- 19 Nov: `gh` has the `workflow` scope, so CI lives in `.github/workflows/`.
- 19 Nov: GitHub accepted branch protection on `main` (PR required, no approvals, applies to admins).
- 19 Nov: Stripe can't back-date history, so the practice company's 24 months are fixtures (spike S0.5.3).
- 19 Nov: a shell quoting slip ran `gh auth refresh -s project` by accident. It failed (non-interactive) and changed nothing.
- 19 Nov: `create-next-app` installed Next.js 16.4 and Tailwind 4.3, newer than the plan assumed. Its notes say to read `node_modules/next/dist/docs/` before writing Next code.

## Cloud database

Migrations applied to the cloud project are logged in [`../runbooks/supabase.md`](../runbooks/supabase.md). The S3.1 migrations are being applied on 20 Nov.

## Working notes for the main session

- Secrets present in `..\.secrets\local.env`: `STRIPE_DATA_SANDBOX_KEY` only. Empty: Supabase cloud secret, Anthropic, Intuit, Stripe Connect, Stripe billing.
- Issues per sprint: `node scripts/gh/create-sprint-issues.mjs S<n>`.
- Ship a chunk: `node scripts/gh/ship.mjs --title "S1.2 · …" --body pr.md --close S1.2.1,… [--blocked "S1.2.9=reason"]`.
- Never put backticks inside a double-quoted shell string. Use the editor or a quoted heredoc.
