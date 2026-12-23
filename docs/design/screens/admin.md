# Screen spec · Admin console (S2.5.7)

Back to the [design index](../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

The StratiqAI team's own room, for staff only: see who asked for early access, turn a lead into an invited client, watch each client's onboarding and whether their syncs are healthy. It deliberately shows **no client numbers by default**: staff see status, not cash, MRR or transactions. The console map is in [ia.md](../archive/2026-11-21/ia.md).

## Where it lives

| Screen        | App URL               | Prototype URL                   |
| ------------- | --------------------- | ------------------------------- |
| Overview      | `/admin`              | `/prototype/admin`              |
| Leads list    | `/admin/leads`        | `/prototype/admin/leads`        |
| Add client    | `/admin/leads/new`    | —                               |
| Lead detail   | `/admin/leads/[id]`   | `/prototype/admin/leads/[id]`   |
| Clients list  | `/admin/clients`      | `/prototype/admin/clients`      |
| Client detail | `/admin/clients/[id]` | `/prototype/admin/clients/[id]` |
| Invites       | `/admin/invites`      | `/prototype/admin/invites`      |
| Sync health   | `/admin/sync`         | `/prototype/admin/sync`         |

Signed-in staff only; anyone else gets "Page not found".

## Layout

The same AppShell with a different sidebar (Overview, Leads, Clients, Invites, Sync health) and a Banner "Admin console · staff only". No date range, no privacy toggle (there are no client numbers to hide).

```
+-----------+--------------------------------------------------+
| Admin     | [Banner: Admin console · staff only]             |
|  Overview | Leads                                  [Export]  |
|  Leads *  | Search  [New][Contacted][Won][Lost]              |
|  Clients  | +------------------------------------------------+|
|  Invites  | | Name | Company | Stage | Plan | Status | When  ||
|  Sync     | | ...                                    < 1 2 > ||
|  health   | +------------------------------------------------+|
+-----------+--------------------------------------------------+
```

## Elements

**Built 24 Dec 2026:** Needs attention, Connections, Sync health on the client page, "Trigger sync" (named "Refresh now"), and Manage client (edit, pause, close, reopen). As built: [client-health.md](../../runbooks/client-health.md). The separate Sync health page isn't built.

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. The admin console reads leads, companies, invites, onboarding progress and sync logs; it reads no engine metrics.

### Overview

| Element         | Component from `@stratiq/ui` | Data source                                                                             | Behaviour                                                           |
| --------------- | ---------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Counts          | Grid of MetricCard           | Counts of new leads, clients in onboarding, invites waiting, clients with a failed sync | Counts of records, not money. Each card links to its list, filtered |
| Needs attention | — (list), StatusPill         | Failed syncs, expired invites, leads untouched for 3 days                               | Up to 5 rows with "Open"                                            |

### Leads list

| Element | Component                   | Data source | Behaviour                                                                                                                                              |
| ------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Leads   | DataTable, StatusPill, Chip | `leads`     | Columns: Name, Company, Stage, Plan interest, Status, Received. Search; filter chips "New", "Contacted", "Won", "Lost"; sort; pagination; "Export CSV" |

### Lead detail

| Element      | Component                      | Data source                                                                                                                | Behaviour                                                                                                                                                         |
| ------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Form answers | — (definition list)            | The lead form fields: `name`, `work_email`, `company`, `stage`, `heard_from`, `challenge`, `loi_interest`, `plan_interest` | Read-only, labelled in words: Name, Work email, Company, Stage, How they heard about us, Their biggest challenge, Interested in a letter of intent, Plan interest |
| Status       | Select                         | `leads.status`                                                                                                             | New, Contacted, Won, Lost. A change is logged with who and when                                                                                                   |
| Notes        | TextField (multi-line), Button | Lead notes                                                                                                                 | "Add note"; notes list newest first with author and time                                                                                                          |
| Send invite  | Button → dialog                | Creates the company and an invite                                                                                          | Dialog: company name, the founder's email (pre-filled), plan agreed (Select). Toast "Invite sent to maya@keystoneops.example"                                     |
| Activity     | — (list)                       | Audit log for this lead                                                                                                    | Received, status changes, notes, invite sent                                                                                                                      |

### Clients list

| Element | Component             | Data source                                                 | Behaviour                                                                                                                                        |
| ------- | --------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clients | DataTable, StatusPill | `companies`, `onboarding_progress`, `connections`, sync log | Columns: Company, Onboarding (e.g. "Step 5 of 8"), QuickBooks, Stripe, Last sync, Plan status. Filter chips "Onboarding", "Live", "Sync problem" |

### Client detail

| Element           | Component                 | Data source               | Behaviour                                                                    |
| ----------------- | ------------------------- | ------------------------- | ---------------------------------------------------------------------------- |
| Onboarding status | Stepper (read-only)       | `onboarding_progress`     | The same eight steps the founder sees, with done, current, skipped and error |
| Connections       | — (two cards), StatusPill | `connections`             | Status and last synced for QuickBooks and Stripe; no data                    |
| Sync health       | DataTable                 | Sync log for this company | Last 10 syncs: when, source, result, duration, error reason                  |
| Team              | DataTable                 | Memberships               | Name, email, role, status, last seen                                         |
| Plan              | StatusPill                | `billing` status          | Plan name and status only                                                    |
| No-numbers notice | Banner (inline, info)     | Static                    | "Client numbers are hidden. Staff see status only."                          |
| Actions           | Button                    | —                         | "Resend invite", "Trigger sync" (logged)                                     |

### Invites

| Element    | Component                             | Data source | Behaviour                                                                                                                                      |
| ---------- | ------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Invites    | DataTable, StatusPill, Chip           | Invites     | Columns: Email, Company, Sent, Status (Sent, Accepted, Expired), Sent by. Filter chips per status. Row actions "Resend" and "Revoke" (confirm) |
| New invite | Button → the same dialog as on a lead | —           | For clients who did not come through the form                                                                                                  |

### Sync health

| Element             | Component             | Data source                          | Behaviour                                                                                                                           |
| ------------------- | --------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Last night's result | Grid of MetricCard    | Counts: syncs run, succeeded, failed | Counts only                                                                                                                         |
| Syncs               | DataTable, StatusPill | Sync log across companies            | Columns: Company, Source, Started, Result, Duration, Reason. Filter chips "Failed", "QuickBooks", "Stripe". Row links to the client |

## States

| State                          | What staff see                                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Empty: no leads                | EmptyState: "No leads yet" · "Early-access requests from the website appear here."                                    |
| Empty: no clients              | "No clients yet" · "Send an invite from a lead to create the first one."                                              |
| Empty: no invites              | "No invites sent yet."                                                                                                |
| Loading                        | Table Skeleton (eight rows); detail pages show a header Skeleton and section Skeletons                                |
| Partial: client mid-onboarding | Connections show "Not connected"; sync health shows "No syncs yet"                                                    |
| Partial: lead already invited  | "Send invite" is replaced by "Invite sent 14 Nov" with "Resend"                                                       |
| Not staff                      | "Page not found"                                                                                                      |
| Error                          | ErrorState: "We couldn't load this list" · "Try again". Failed action: Toast "That didn't work. Nothing was changed." |

## Copy

| Where                | Text                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Banner               | "Admin console · staff only"                                                                                                           |
| Stage labels         | "Pre-seed" · "Seed" · "Series A" · "Series B or later" · "Other"                                                                       |
| Plan interest labels | "Design partner" · "Early bird" · "Standard"                                                                                           |
| Invite dialog        | Title "Send invite" · help "They'll get a link that works for 7 days and set their own password." · buttons "Send invite" and "Cancel" |
| Revoke confirm       | "Revoke this invite? The link stops working straight away."                                                                            |
| No-numbers rule      | "Client numbers are hidden. Staff see status only."                                                                                    |

## Mobile notes

- The console is built for a laptop but stays usable on a phone: the sidebar becomes a drawer and tables become stacked rows.
- Lead detail puts Status and "Send invite" above the form answers.

## Built in

S3.4 (admin console: leads, lead detail, clients, invites), S4.1.3 (onboarding progress feeds the clients list), S6 and S7 (sync logs), S14 (support access to client numbers, with consent and an audit entry, if it is ever added; not in this spec).
