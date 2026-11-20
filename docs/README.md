# StratiqAI V1 · Documentation index

Everything about V1 is documented here. If you have lost your place, read [`plan/08-how-we-work-sprint-by-sprint.md`](plan/08-how-we-work-sprint-by-sprint.md) and [`plan/10-lessons-learned.md`](plan/10-lessons-learned.md) first, then [`sprints/PROGRESS.md`](sprints/PROGRESS.md).

| Folder                                                | What is in it                                                                                                         |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [`../reference/nova/`](../reference/nova/MANIFEST.md) | Read-only snapshot of Arnav's Nova frontend, the base of the app (S2.2.1). Never edited, never imported               |
| [`plan/`](plan/README.md)                             | Copy of the master plan (sprint pages with the walk's notes, lessons, research pages, archive) and stabilization plan |
| [`process/`](process/README.md)                       | How we work and the definition of done                                                                                |
| [`sprints/`](sprints/README.md)                       | The live tracker `PROGRESS.md`, one log per sprint, the 19 Nov state snapshot, the archive                            |
| [`decisions/`](decisions/README.md)                   | One ADR per decision, spike reports, questions for the owner                                                          |
| [`architecture/`](architecture/README.md)             | System map, data flow, sequence diagrams                                                                              |
| [`data/`](data/README.md)                             | Canonical schema, data dictionary, metric map, practice company, answer key                                           |
| [`design/`](design/README.md)                         | Vision, principles, familiarity study, design system, screen specs                                                    |
| [`engine/`](engine/README.md)                         | One page per metric, checks, differences from Stripe and QuickBooks                                                   |
| [`api/`](api/README.md)                               | Contracts for our own endpoints (leads form and others)                                                               |
| [`runbooks/`](runbooks/README.md)                     | Local setup, access register, emails, connectors, incidents                                                           |
| [`security/`](security/README.md)                     | Threat model, RLS matrix, roles, SOC 2 checklist, data handling                                                       |
| [`website/`](website/README.md)                       | Message, claims audit, site map, wireframes for the main website                                                      |
| [`reference/`](reference/README.md)                   | Read-only inputs: owner answers, Metric Source Map, track notes, audits                                               |

**Parked (stabilization ST5).** Work built ahead of plan waits on branches until its sprint merges it: the connectors and their docs (`architecture/connectors.md`, `runbooks/stripe-data.md`, `runbooks/quickbooks.md`) on `parked/s6-s7-connectors` (S6, S7); the engine core on `parked/s8-engine-core` (S8); the AI CFO and `ai/` on `parked/s11-ai-cfo` (S11). Their ADRs (0070–0073, 0090, 0091) stay here, so some of their links only resolve on those branches.

Also at the repo root: [`CLAUDE.md`](../CLAUDE.md) (rules for Claude sessions) and [`CHANGELOG.md`](../CHANGELOG.md) (one entry per sprint).

## Rules for documents

- A block is not done until its docs are updated.
- Every folder has a `README.md` that lists its files.
- Plain English first. No secrets, ever: name where a secret lives, never its value.
- Where a reference document and the plan differ, the plan wins.
