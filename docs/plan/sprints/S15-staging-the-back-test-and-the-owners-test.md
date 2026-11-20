> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S15-staging-the-back-test-and-the-owners-test.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S15 · Staging, the back-test and the owner's test

[Master plan](../README.md) · [All sprints](README.md) · previous: [S14](S14-hardening-and-trust.md) · next: [S16](S16-first-real-founder.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Staging and the owner's test: the full product runs on a staging copy of the cloud, passes the back-test against the answer key, and passes the owner's own test.

## Where it stands (20 Nov 2026)

Not started.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S14](S14-hardening-and-trust.md) |
| **Needs from outside** | The owner's time for his test. Staging accounts (cloud ownership, DEC-19). |
| **Sprints that need this one** | [S16](S16-first-real-founder.md), [W3](W3-launch-the-site.md) |

## The plan: goal, demo, chunks and blocks

**Goal:** the full product runs on staging (cloud), passes the back-test, and passes the owner's own test against the signed answer key.

**Done when (demo):**
1. Staging is live: Vercel + a Supabase staging project + the job runner + email, all with staging keys.
2. The practice company is seeded and syncing nightly from the sandboxes.
3. The back-test report is accepted.
4. The owner has run his test session and signed it off, or a fix list exists.
5. The feedback widget is collecting notes.

**Sections:** Main session leads; everyone fixes. **Depends on:** S14.

### S15.1 · Staging environment

| ID | Block | Done when |
|---|---|---|
| S15.1.1 | `OWNER` Supabase staging project in the company organisation (DEC-19) | Project exists |
| S15.1.2 | Vercel projects for app and website, staging domain, environment variables per environment | Deploys from `main` |
| S15.1.3 | Migrations applied by CI to staging; never by hand | Pipeline runs |
| S15.1.4 | Job runner, email domain (sending records verified) and webhooks pointed at staging | Events flow |
| S15.1.5 | `DOC` Deploy and rollback runbook | `docs/runbooks/deploy.md` |

### S15.2 · Practice company on staging

| ID | Block | Done when |
|---|---|---|
| S15.2.1 | Connect the QuickBooks sandbox and the Stripe sandbox through the real one-click flows | Connected |
| S15.2.2 | Nightly syncs and engine runs for a week without manual fixes | Sync log clean |
| S15.2.3 | `TEST` Staging results vs the answer key | 100% match |

### S15.3 · Back-test and owner's test

| ID | Block | Done when |
|---|---|---|
| S15.3.1 | `TEST` Back-test as of 6 months ago on staging data | Report accepted |
| S15.3.2 | `OWNER` Owner's test session: his questions, his checks, his signed answer key | Sign-off or a fix list |
| S15.3.3 | Fix list closed and re-tested | All items closed |

### S15.4 · Feedback

| ID | Block | Done when |
|---|---|---|
| S15.4.1 | `FE` In-app feedback widget (owner's scope table: "dashboard/feedback"): screenshot, note, page, run ID | Notes reach admin |
| S15.4.2 | `TEST` Performance and cost check on staging (page speed, AI cost per answer, job durations) | Numbers recorded against budgets |
