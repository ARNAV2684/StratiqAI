# PROGRESS · live tracker

**If you have lost your place or your context was compacted: read this file, then the current sprint in [`../plan/`](../plan/README.md), then continue from "Next step".**

Updated after every block. Times are IST.

## Now

- **Sprint:** S1 Skeleton that runs
- **Chunk:** S1.1 Monorepo
- **Next step:** scaffold pnpm + Turborepo, apps and packages.

## Finished

| Item | What | PR |
|---|---|---|
| **S0** | Home base: all six chunks. Log: [S0.md](S0.md) | #2, #23, #73, #93, #97, #98 |

## Blocked

| Block | What is missing | Who unblocks it |
|---|---|---|
| S0.1.6 (Project board only) |  login lacks the  scope | Arnav:  |
| S0.2.2, S0.5.1 (live half) | Separate Stripe platform account with Connect on | Arnav or the owner |
| S0.2.3 | StratiqAI billing Stripe test account | Arnav or the owner |
| S0.2.4, S0.2.5, S0.5.2, S0.5.4 | Intuit developer app, sandbox company, production review | Owner |
| S0.3.3 | Owner call on Fri 20 Nov | Arnav |

## Provisional decisions (Arnav to confirm)

Listed in [`../decisions/README.md`](../decisions/README.md). Each provisional ADR is marked "Provisional: decided autonomously 19–20 Nov; Arnav to confirm."

## Plan changes and surprises

- 19 Nov: an earlier session had already pushed the first commit to `main` and left the docs skeleton uncommitted on `s0-1-repo-home`. This run continued from it.
- 19 Nov: `gh` has the `workflow` scope, so CI lives in `.github/workflows/`.

## Working notes for the main session

- Secrets present in `..\.secrets\local.env`: `STRIPE_DATA_SANDBOX_KEY` only. Empty: Supabase cloud secret, Anthropic, Intuit, Stripe Connect, Stripe billing.
- Issues are created per sprint with `node scripts/gh/create-sprint-issues.mjs S<n>`.
