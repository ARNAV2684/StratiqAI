> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S13-watch-action-required-and-the-morning-email.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S13 · Watch: Action required and the morning email

[Master plan](../README.md) · [All sprints](README.md) · previous: [S12](S12-memory-that-compounds-the-hero.md) · next: [S14](S14-hardening-and-trust.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · this sprint's briefing: `../briefings/S13.md` (written during the walk)

## In simple words

Watch: checks run every night and fill an "Action required" list (from Nova's Alerts), and one morning email tells the founder only what's new and important.

## Where it stands (20 Nov 2026)

Not started.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S8](S08-engine-v1-one-set-of-numbers.md) |
| **Needs from outside** | Resend for email (set up in S3.5). |
| **Sprints that need this one** | [S14](S14-hardening-and-trust.md) |
| **Note** | Uses S12's morning brief wording when it exists. |

## The plan: goal, demo, chunks and blocks

**Goal:** after every nightly sync, fixed rules (no AI) fill an Action required list. Each morning, new High and Medium items go out in one email. The founder can dismiss an item with a reason, which is saved in the Decisions history.

**Done when (demo):**
1. On the practice company, the planted edge cases each produce the right item at the right priority.
2. The Action required page lists them by priority, each linking to its records.
3. The next morning's email contains only new High and Medium items and never repeats one.
4. A dismissal requires a reason and appears in the Decisions history.
5. Nothing on this page changes a number.

**Sections:** §5 (checks), §2 (screen), §3 (email). **Depends on:** S6, S7, S8; S12 for the AI-written brief.

### S13.1 · The checks (fixed rules)

| ID | Block | Done when |
|---|---|---|
| S13.1.1 | `BE` **High:** connection broken or data out of date; a data check failed (tie-out mismatch); an engine run failed | Test per rule |
| S13.1.2 | `BE` **Medium:** possible duplicate (same party, same amount, within 10 days); Stripe vs QuickBooks revenue differ by over 10% (names the annual-plan cause when it applies); growth rate capped; bank account to confirm; non-USD records left out | Test per rule |
| S13.1.3 | `BE` **Low:** over 10% of transactions uncategorised; an opening-balance setup entry; test-mode records ignored | Test per rule |
| S13.1.4 | `BE` Checks run after every nightly sync and after "Refresh now"; each rule versioned | Runs in the job chain |
| S13.1.5 | `DOC` Check catalogue: rule, priority, plain-English message, how to fix | `docs/engine/checks.md` |

### S13.2 · Action required list

| ID | Block | Done when |
|---|---|---|
| S13.2.1 | `DB` `action_items`: rule, priority, message, links to records, first seen, status (open / dismissed / resolved), reason, who | Migration + types |
| S13.2.2 | `BE` The same problem never creates a second open item; resolved items close themselves when the data is fixed | Tests |
| S13.2.3 | `FE` Action required page: sorted by priority, plain-English messages, "view records", "dismiss with a reason" | Matches the S2 spec |
| S13.2.4 | `FE` Bell count in the top bar; preview on Home | Works |
| S13.2.5 | `BE` A dismissal writes a decision event (S10) and a memory (S12) | Both rows exist |

### S13.3 · Morning email

| ID | Block | Done when |
|---|---|---|
| S13.3.1 | `BE` Daily job per company in its timezone: new High and Medium items only, never the same item twice, plus the morning brief (S12.6) | Test over three simulated days |
| S13.3.2 | `BE` Email template: short, plain English, deep links into the app | Preview renders |
| S13.3.3 | `FE` Notification settings: who receives it, on or off | Works |
| S13.3.4 | `BE` No email when there is nothing new (unless the founder opts in to a daily summary) | Test |

**Not in V1:** alerts on metric swings, runway alerts, Risk Radar.
