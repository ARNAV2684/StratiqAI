# ADR-0012 · Private repo on Arnav's account; everything documented there

- **Plan ID:** L11
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

The inputs for StratiqAI are spread across Drive, Lucid, Arnav's laptop and the earlier vendors' repo. A new Claude session needs one place to find the current truth.

## Decision

The private repo `ARNAV2684/StratiqAI`, on Arnav's account, is the single home for code and documents. Everything is documented there.

## Why

- One place to look, with history, for both code and decisions.
- Docs that live next to the code get updated with the code.

## Consequences

- No block is done until its docs are updated; the pull-request template asks "docs updated?".
- `docs/` follows the map in the plan (plan, decisions, architecture, data, design, engine, ai, runbooks, security, sprints, reference).
- Secrets never go in the repo; `docs/runbooks/access.md` records where each secret lives, never the secret.
- Originals of the inputs stay on Arnav's laptop and in Drive; copies or summaries sit in `docs/reference/`.
- The repo being on a personal account is a known risk, handled in [ADR-0033](ADR-0033-cloud-account-ownership.md).
