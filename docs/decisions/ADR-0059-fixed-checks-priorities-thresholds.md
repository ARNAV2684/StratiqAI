# ADR-0059 · The fixed checks, their priorities and thresholds

- **Plan ID:** S13.1
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S13 (chunk S13.1); the engine checks are built in S8

## Context

The Action required list is fed by fixed rules: "Severity is set by fixed rules, not by the AI" (OQ6). The owner named the checks and their priorities (OQ6, OQ10, OQ16, OQ17). Some thresholds were missing (stale data, U12) and the list needed to be written down once.

## Decision

**High**

- Connection broken.
- Data stale: the last successful sync is more than 48 hours old ([ADR-0042](ADR-0042-d4-dates-cash-anchor-stale-data.md)).
- A sync failed.
- A data check failed: account roll-forward, P&L tie-out, or balance-sheet cash tie-out ([ADR-0045](ADR-0045-d9-api-equivalence-tie-out-checks.md)).
- An engine run failed.

**Medium**

- Possible duplicate ([ADR-0056](ADR-0056-look-alike-duplicates-flagged-and-counted.md)).
- Stripe and QuickBooks revenue differ by more than 10%. It names the annual plan when a yearly line was invoiced that month (OQ10).
- Growth rate capped ([ADR-0058](ADR-0058-u10-u11-u13-how-flags-and-warnings-are-counted.md)).
- A bank account to confirm.
- Non-USD records left out (OQ17).

**Low**

- More than 10% of a month's transactions uncategorised: by transaction count, strictly above 10%.
- An opening-balance setup entry.
- Test-mode records ignored (live companies only).

**For every rule**

- Each rule has an ID and a version.
- Severity is fixed by rule, never by the AI.

## Why

- High means the numbers may be wrong or old. Medium means a number may need a second look. Low is for information.
- Fixed, versioned rules can be tested one by one and traced (OQ21).
- "Strictly above" matches the map's worked checks: exactly 10% gives no warning.

## Consequences

- The catalogue is `docs/engine/checks.md`: rule, priority, plain-English message, how to fix.
- The daily email covers new High and Medium items only (OQ6).
- Not in V1: alerts on metric swings, runway alerts, adjustable thresholds (OQ6).
- Changing a threshold or a priority is a new rule version.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 8, 9, 12 and 13.
