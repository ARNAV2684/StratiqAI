# ADR-0104 · The repo stays public, on purpose, with guards

- **Status:** Accepted by Arnav, 15 Dec 2026: "if github actions is causing problem make repo public".
- **Date:** 15 Dec 2026
- **Plan:** `master-plan\SECURITY-MASTER-PLAN.md`, SEC0.A (security roadmap v3, "Today")

## Context

The repo has been public since 30 Nov 2026, when GitHub Actions stopped starting jobs on the private repo (spending limit). The security roadmap (8 Dec) asks for a deliberate choice: private, or public on purpose, and in both cases a check of the full history.

The check (SEC0.B, 15 Dec 2026) found no real key in any commit on any branch (993 commits, 119 branches) and none in the 706 issues, pull requests and comments. Every hit was code reading a variable, a test fixture, or the CI database's local default password. The repo has no Actions secrets, so no CI log can leak a key.

Going private needs a paid GitHub plan, both for Actions minutes and for branch protection on a private repo.

## Decision

- The repo **stays public**.
- GitHub's **secret scanning and push protection** are switched on (free on public repos). A push that contains a known key format is blocked by GitHub, in addition to the gitleaks pre-commit hook and the gitleaks CI step.
- **Security pages never enter the repo.** The plan mirror skips `SECURITY-*.md` and `PRIVATE-*.md` (`scripts/docs/mirror-plan.mjs`, tested). The security report, the security plan, the access register and the history-scan notes stay in Arnav's `master-plan\` folder.
- Nothing in the repo may name a security gap that is still open, a person's private email, or who holds which production key.

## Consequences

- The code, the RLS policies and the architecture are readable by anyone. Security must not depend on them being secret; it rests on the keys, row-level security, server checks and MFA.
- If the product later needs a private repo (an investor, Intuit's review or a pen tester asks), revisit this together with a paid GitHub plan.
