# ADR-0105 · Production gets its own Supabase project, on Pro, in the company's organisation

- **Status:** Proposed. Taken as the recommended option during the security sprints (Arnav, 15 Dec 2026: "Go with the recommended option which you suggest"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 15 Dec 2026
- **Plan:** security sprint SEC1.A (decisions D6 and D7)
- **Related:** [ADR-0033](ADR-0033-cloud-account-ownership.md) (who owns the cloud accounts; still open with the owner)

## Context

The only cloud database is `StratiqAI` (`ozwccwjbsytxbxsdtzmx`), on Supabase's free plan in Arnav's personal organisation. It has no backups, and it is also staging. The security roadmap (8 Dec 2026) says production needs its own project on a paid plan, with backups and a tested restore, before any real customer data.

## Decision

- **A new project, `StratiqAI-prod`,** separate from staging, with its own keys. Staging keeps the current project.
- **Pro plan with daily backups** (kept 7 days) to start. That meets the roadmap's proposed recovery point (24 hours). Point-in-time restore is added later if a contract needs a shorter recovery point.
- **The company's organisation** (`info@stratiqai.ai`), as the owner's Q22 answer and ADR-0033's recommendation say, with MFA required for every member.
- **Region West US (Oregon),** beside staging and Vercel's `pdx1`.
- Production keys live only in Vercel's production environment and GitHub's `production` environment. Local code never reaches production.

The steps are in [`../runbooks/production.md`](../runbooks/production.md).

## Consequences

- A monthly cost (Pro plan), paid by the company. A person creates the project; Claude doesn't.
- Migrations reach production only through CI (security sprint SEC1.B).
- ADR-0033 stays open for the repo's handover; this ADR settles only where the production database lives.
