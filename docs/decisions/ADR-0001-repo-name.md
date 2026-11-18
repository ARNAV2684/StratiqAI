# ADR-0001 · Repo name

- **Plan ID:** DEC-01
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Done before S0 (decided by Arnav)

## Context

V1 is built from scratch, so it needs a new home that is clearly separate from the earlier vendors' `stratiqai-app` repo.

## Decision

The repo is called `StratiqAI`. It is the private repo `ARNAV2684/StratiqAI`, created by Arnav on 18 Nov 2026.

## Why

- The plain product name is easy to find and leaves no doubt which repo is the real one.
- A new repo means no history, branches or settings carried over from earlier work.

## Consequences

- All code and documents for V1 live in this one repo (see [ADR-0012](ADR-0012-private-repo-documented.md)).
- The local working folder is `stratiqai-v1`; the remote name is `StratiqAI`.
- The repo sits on Arnav's personal account for now. Who owns it in the long run is covered by [ADR-0033](ADR-0033-cloud-account-ownership.md).
