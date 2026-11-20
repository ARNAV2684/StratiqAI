> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/06-watch-hardening-launch.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 6 · Watch, hardening and launch (S13, S14, S15, S16)

Back to the [master plan](README.md).

---

## S13 · Watch: Action required and the morning email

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

---

## S14 · Hardening and trust

**Goal:** security, privacy, the audit trail and reliability are good enough to hold a real company's books, with the owner's SOC 2 checklist habits in place.

**Done when (demo):**
1. The RLS matrix is tested for every table.
2. Tokens are encrypted and the key-rotation runbook has been rehearsed.
3. The audit log covers every write.
4. A backup restore drill has been done on staging.
5. Disconnecting and deleting a company's data works end to end.
6. The threat model and the SOC 2 checklist are each mapped to real controls.
7. Error alerts reach you.

**Sections:** Main session leads; every section fixes its own items. **Depends on:** S3–S13.

### S14.1 · Access and data isolation

| ID | Block | Done when |
|---|---|---|
| S14.1.1 | `SEC` RLS matrix: every table × role (owner, admin, member, viewer, staff roles, jobs), each cell tested | `docs/security/rls-matrix.md` + tests |
| S14.1.2 | `SEC` Least privilege for jobs (service access only where needed, never in the browser) | Review + test |
| S14.1.3 | `SEC` Optional two-factor sign-in for founders; required for staff | Works |
| S14.1.4 | `SEC` Break-glass access for support: reason required, time-limited, logged, founder notified | Works |

### S14.2 · Secrets and encryption

| ID | Block | Done when |
|---|---|---|
| S14.2.1 | `SEC` Connection tokens encrypted (DEC-07); a key-rotation runbook, rehearsed | Runbook + drill log |
| S14.2.2 | `SEC` Secret scanning in CI and pre-commit; no secrets in logs, errors or analytics | Tests |
| S14.2.3 | `SEC` Environment separation: local, staging and production never share keys | Access register updated |

### S14.3 · Audit trail (the owner's auditability rule)

| ID | Block | Done when |
|---|---|---|
| S14.3.1 | `SEC` Audit events for every write: sign-ins, invites, role changes, connections, syncs, assumption changes, dismissals, memory edits, exports | Coverage test |
| S14.3.2 | `FE` Audit view for company owners (their own company) and staff | Works |
| S14.3.3 | `SEC` Audit records can't be edited or deleted by the app | Enforced in the DB |

### S14.4 · Privacy and data lifecycle

| ID | Block | Done when |
|---|---|---|
| S14.4.1 | `SEC` Disconnect a source: revoke tokens, stop syncs, keep or delete the data (founder's choice) | End-to-end test |
| S14.4.2 | `SEC` Delete a company: everything removed (incl. memories, conversations and raw records) except legally required billing records | End-to-end test + report |
| S14.4.3 | `SEC` Data export for a company (their numbers, memories, decisions) | Works |
| S14.4.4 | `DOC` `OWNER` Privacy policy, terms and subprocessors list updated (Supabase, Vercel, Anthropic, Resend, job runner, Sentry, PostHog, Intuit, Stripe); a DPA for design partners | Published with owner approval |

### S14.5 · Reliability and monitoring

| ID | Block | Done when |
|---|---|---|
| S14.5.1 | `BE` Error monitoring with alerts to you; a sync-failure dashboard in admin | Alerts arrive |
| S14.5.2 | `BE` Backups and point-in-time restore on staging; a restore drill | Drill log |
| S14.5.3 | `BE` Rate limits on every public endpoint (forms, sign-in, webhooks, chat) | Tests |
| S14.5.4 | `BE` Job retries, dead-letter handling and an admin "re-run" button | Works |

### S14.6 · SOC 2 habits and threat model

| ID | Block | Done when |
|---|---|---|
| S14.6.1 | `SEC` Map the owner's 9-item SOC 2 checklist to concrete controls and evidence | `docs/security/soc2-checklist.md` |
| S14.6.2 | `SEC` Threat model: data leak between companies, token theft, prompt injection, webhook spoofing, insider access | `docs/security/threat-model.md` |
| S14.6.3 | `SEC` Dependency scanning and an update policy | CI job |
| S14.6.4 | `TEST` Self-run penetration checklist (auth, RLS, IDOR, webhooks, uploads, rate limits) | Report |

---

## S15 · Staging, the back-test and the owner's test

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

---

## S16 · First real founder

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
