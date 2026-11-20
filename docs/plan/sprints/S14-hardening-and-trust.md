> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S14-hardening-and-trust.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S14 · Hardening and trust

[Master plan](../README.md) · [All sprints](README.md) · previous: [S13](S13-watch-action-required-and-the-morning-email.md) · next: [S15](S15-staging-the-back-test-and-the-owners-test.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Hardening and trust: security, privacy, audit trail and reliability checked end to end, so the product is fit to hold a real company's books.

## Where it stands (20 Nov 2026)

Not started.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S3](S03-accounts-invites-and-the-admin-console.md), [S4](S04-onboarding-and-billing.md), [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S8](S08-engine-v1-one-set-of-numbers.md), [S9](S09-dashboard-on-real-numbers.md), [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S12](S12-memory-that-compounds-the-hero.md), [S13](S13-watch-action-required-and-the-morning-email.md) |
| **Needs from outside** | The owner, for the legal pages (privacy, terms, subprocessors). |
| **Sprints that need this one** | [S15](S15-staging-the-back-test-and-the-owners-test.md) |

## The plan: goal, demo, chunks and blocks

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

### S14.7 · From the competitor study

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S14.7.1 | `DOC` Facts for the website's Security page (W2.1.4), in Nume's format and true of V1 only: read-only connections; tokens encrypted; each company sees only its own rows; an audit log of every change; data not used to train AI models. No SOC 2 claim (E19) | Each line links to its control in this sprint |
