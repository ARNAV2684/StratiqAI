# PROGRESS · live tracker

**If you have lost your place or your context was compacted: read this file, then the current sprint in [`../plan/`](../plan/README.md), then continue from "Next step".**

Updated after every block. Times are IST.

## Now

- **Sprint:** S0 Home base
- **Chunk:** S0.1 Repo and documentation home
- **Block:** S0.1.5–S0.1.8
- **Next step:** merge the S0.1 PR, then S0.6, S0.3, S0.4, S0.2, S0.5.

## Finished

| Item | What | PR |
|---|---|---|
| S0.1.2 | First push: README, Node `.gitignore`, `main` created | direct first commit `66c2619` |

## Blocked

| Block | What is missing | Who unblocks it |
|---|---|---|
| S0.1.6 (Project board only) | `gh` login lacks the `project` scope | Arnav: `gh auth refresh -s project` |

## Provisional decisions (Arnav to confirm)

Listed in [`../decisions/README.md`](../decisions/README.md). Each provisional ADR is marked "Provisional: decided autonomously 19–20 Nov; Arnav to confirm."

## Plan changes and surprises

- 19 Nov: an earlier session had already pushed the first commit to `main` and left the docs skeleton uncommitted on `s0-1-repo-home`. This run continued from it.
- 19 Nov: `gh` has the `workflow` scope, so CI lives in `.github/workflows/`.

## Working notes for the main session

- Secrets present in `..\.secrets\local.env`: `STRIPE_DATA_SANDBOX_KEY` only. Empty: Supabase cloud secret, Anthropic, Intuit, Stripe Connect, Stripe billing.
- Issues are created per sprint with `node scripts/gh/create-sprint-issues.mjs S<n>`.
