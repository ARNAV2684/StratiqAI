> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S16-first-real-founder.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S16 · First real founder

[Master plan](../README.md) · [All sprints](README.md) · previous: [S15](S15-staging-the-back-test-and-the-owners-test.md) · next: [W1](W1-story-and-structure.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

The first real founder: production approvals in hand, the product live, and the first design partner using V1 on their real books.

## Where it stands (20 Nov 2026)

Not started.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S15](S15-staging-the-back-test-and-the-owners-test.md) |
| **Needs from outside** | Intuit's production approval; Stripe live access; a design partner. |
| **Sprints that need this one** | None |

## The plan: goal, demo, chunks and blocks

**Goal:** Intuit production approval and Stripe live mode are in hand, production is running, and the first design partner is onboarded and using V1.

**Done when (demo):**
1. Production is live at app.stratiqai.ai (DEC-17).
2. A real design partner goes from invite to dashboard with their own QuickBooks and Stripe.
3. Their numbers are checked with them against their own QuickBooks and Stripe.
4. The first week of nightly syncs and morning emails runs cleanly.
5. Launch metrics are being tracked.

**Sections:** Main session leads; all on call. **Depends on:** S15; Intuit production approval (started S0.2.5); Stripe platform approval for one-click (DEC-08).

### S16.1 · Production approvals

| ID | Block | Done when |
|---|---|---|
| S16.1.1 | `OWNER` Intuit production keys (app review passed) | Keys stored safely |
| S16.1.2 | `OWNER` Stripe live-mode access for the connector and for billing (separate keys) | Keys stored safely |
| S16.1.3 | `OWNER` Domain: app.stratiqai.ai pointed at production | DNS live |

### S16.2 · Production

| ID | Block | Done when |
|---|---|---|
| S16.2.1 | Production Supabase project (company organisation), backups on, two-factor for all staff | Live |
| S16.2.2 | Production deploy from a tagged release; rollback rehearsed | Live |
| S16.2.3 | Monitoring and alerts on (errors, sync failures, email failures, AI cost) | Alerts tested |

### S16.3 · First design partner

| ID | Block | Done when |
|---|---|---|
| S16.3.1 | Admin console: lead → convert → invite for the design partner | Invite sent |
| S16.3.2 | Guided onboarding call; first sync; numbers checked with the founder against their own QuickBooks and Stripe | Founder agrees the numbers |
| S16.3.3 | Daily check of their sync log, action items and AI answers for the first two weeks | Checklist kept |
| S16.3.4 | `DOC` Support playbook (common questions, how to re-sync, how to explain a number gap) | `docs/runbooks/support.md` |

### S16.4 · Launch measures

| ID | Block | Done when |
|---|---|---|
| S16.4.1 | Measures from the README section 12 on an admin page: time to first numbers, checker pass rate, sync success, "came back without an email" | Page shows real data |
| S16.4.2 | `DOC` V1 launch note and CHANGELOG entry; plan for V1.1 from the feedback | Merged |
