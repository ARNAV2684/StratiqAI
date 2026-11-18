# StratiqAI V1

An AI CFO for companies with CFO-level complexity and no full-time finance leader: continuous AI finance that remembers the why behind every decision.

This private repo is the single home for the V1 code and documents: the main website, the client app (onboarding, dashboard, AI CFO) and the backend.

## Where to start

| You want                          | Go to                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------ |
| The plan: sprints, chunks, blocks | [`docs/plan/README.md`](docs/plan/README.md)                                   |
| Where the build is right now      | [`docs/sprints/PROGRESS.md`](docs/sprints/PROGRESS.md)                         |
| Every document, indexed           | [`docs/README.md`](docs/README.md)                                             |
| Decisions and why                 | [`docs/decisions/`](docs/decisions/README.md)                                  |
| To run it on your machine         | [`docs/runbooks/local-setup.md`](docs/runbooks/local-setup.md) (arrives in S1) |
| Rules for Claude sessions         | [`CLAUDE.md`](CLAUDE.md)                                                       |

## Ground rules, in short

1. Built from scratch. The earlier vendors' work is reference only and is never touched.
2. Local first, then staging, then production.
3. Every number comes from a saved engine run. Screens and the AI never calculate.
4. The two Stripes never mix: billing (StratiqAI charging a client) and data (reading a client's own Stripe).
5. Row-level security on every table, encrypted connection tokens, an audit log of every change.
6. No block is done until its docs are updated. No secrets in the repo, ever.

The full list is in [`docs/plan/README.md`](docs/plan/README.md#3-ground-rules-locked).
