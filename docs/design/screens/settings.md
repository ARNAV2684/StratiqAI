# Screen spec · Settings (S2.5.6)

Back to the [design index](../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

The few things a founder sets once: who the company is, who can sign in, how StratiqAI is paid for, and which emails arrive. Four tabs, short forms, nothing about the engine's rules (those are locked and shown as locked on the Scenarios page).

The Billing tab is StratiqAI charging the company. It is separate from the founder's own Stripe data, which lives under Connections ([connections.md](../archive/2026-11-21/screens/connections.md)). The two never share a screen or wording.

## Where it lives

| Tab           | App URL                   | Prototype URL                       |
| ------------- | ------------------------- | ----------------------------------- |
| Company       | `/settings/company`       | `/prototype/settings/company`       |
| Team          | `/settings/team`          | `/prototype/settings/team`          |
| Billing       | `/settings/billing`       | `/prototype/settings/billing`       |
| Notifications | `/settings/notifications` | `/prototype/settings/notifications` |

`/settings` opens Company.

## Layout

```
+---------+----------------------------------------------------+
| Sidebar | Settings                                           |
|         | [Company] [Team] [Billing] [Notifications]         |
|         |----------------------------------------------------|
|         | Company                                            |
|         |  Company name      [ Northwind Labs            ]   |
|         |  Legal name        [ Northwind Labs, Inc.      ]   |
|         |  Fiscal year starts[ January                 v ]   |
|         |  Timezone          [ America/New_York        v ]   |
|         |  Currency          [ USD (fixed)               ]   |
|         |                                   [Save changes]   |
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Settings shows no engine numbers; it reads company, membership, billing and notification records.

### Company

| Element                  | Component from `@stratiq/ui` | Data source | Behaviour                                                   |
| ------------------------ | ---------------------------- | ----------- | ----------------------------------------------------------- |
| Tabs                     | Tabs                         | —           | Each tab has its own URL                                    |
| Company name, Legal name | TextField                    | `companies` | Company name required                                       |
| Fiscal year starts       | Select                       | `companies` | Month list                                                  |
| Timezone                 | Select                       | `companies` | Sets when the morning email arrives and how dates are shown |
| Currency                 | TextField (read-only)        | Fixed: USD  | Help text: "StratiqAI V1 works in US dollars only."         |
| Save changes             | Button                       | —           | Disabled until something changes. Toast "Saved"             |

### Team

| Element                | Component                                                | Data source                                                         | Behaviour                                                                             |
| ---------------------- | -------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Members                | DataTable, StatusPill                                    | Memberships: name, email, role, status (Active, Invited), last seen | Search when more than 10 members                                                      |
| Role                   | Select (in the row)                                      | Membership role                                                     | Owner, Admin, Viewer. Only an Owner changes roles; there is always at least one Owner |
| Invite                 | Button → dialog with TextField (email) and Select (role) | Creates an invite                                                   | "Send invite". The person sets their own password from the link                       |
| Resend / Cancel invite | Button (text)                                            | Invite                                                              | On Invited rows                                                                       |
| Remove                 | Button (text) → confirm dialog                           | Membership                                                          | Removes access at once; logged                                                        |

Roles in one line each: Owner: everything, including billing and the team. Admin: everything except billing and removing the Owner. Viewer: can read every room and ask the AI CFO; cannot change settings, connections or scenarios.

### Billing (StratiqAI's plan)

| Element        | Component            | Data source                                                                          | Behaviour                                                                                                                            |
| -------------- | -------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Current plan   | — (card), StatusPill | `billing` subscriptions: plan name, price, status (Active, Trial, Past due, No card) | Read-only; changing plan is done with the StratiqAI team in V1                                                                       |
| Card on file   | — (card)             | `billing` customers: brand and last four digits, expiry                              | "Add a card" when none; "Update card" otherwise. Card entry is handled by the payment provider's own secure form                     |
| Manage billing | Button (secondary)   | Opens the billing portal                                                             | "Manage billing"                                                                                                                     |
| Invoices       | DataTable            | `billing` invoices: date, amount, status, download                                   | These are StratiqAI's invoices to the company, not the company's own invoices. Money values are Num and blur with the privacy toggle |
| Pointer        | — (muted text)       | Static                                                                               | "Looking for your Stripe revenue data? That's in Connections."                                                                       |

### Notifications

| Element                | Component      | Data source         | Behaviour                                                                        |
| ---------------------- | -------------- | ------------------- | -------------------------------------------------------------------------------- |
| Morning email          | Toggle         | Per-user preference | "A short email each morning with what changed and any new High or Medium items." |
| Action-required alerts | Toggle         | Per-user preference | "Email me when a new High item appears."                                         |
| Sync finished          | Toggle         | Per-user preference | "Email me when the first sync, or a sync I started, finishes."                   |
| Send time              | — (muted text) | Company timezone    | "Sent around 7 am in America/New_York. Change the timezone under Company."       |

Toggles save at once, with a Toast "Saved".

## States

| State                       | What the founder sees                                                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Empty: Team with one person | "It's just you so far." with "Invite a teammate"                                                                                       |
| Empty: Billing with no card | Plan card with pill "No card" · "Add a card to keep your plan active after the trial."                                                 |
| Empty: no invoices          | "No invoices yet."                                                                                                                     |
| Loading                     | Form Skeleton (five fields) or table Skeleton, per tab                                                                                 |
| Partial: Viewer role        | Fields are read-only with the note "Only an Owner or Admin can change this." The Billing tab is hidden from Viewers and Admins         |
| Partial: plan past due      | Banner (warning): "Your last payment didn't go through. Update your card to keep your plan. Your data is safe."                        |
| Validation                  | "Enter your company name." · "Enter a valid email address." · "This person is already on the team."                                    |
| Unsaved changes             | Leaving a changed form asks: "Leave without saving?"                                                                                   |
| Error                       | ErrorState per tab: "We couldn't load these settings" · "Try again". Save failure: Toast "Not saved. Try again." with the entries kept |

## Copy

| Where                 | Text                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| Tab names             | "Company" · "Team" · "Billing" · "Notifications"                                                            |
| Billing heading       | "Your StratiqAI plan" · line "This is what you pay StratiqAI. It is separate from your own Stripe account." |
| Invite dialog         | Title "Invite a teammate" · help "They'll get a link and set their own password."                           |
| Remove confirm        | "Remove Sam from Northwind Labs? They lose access straight away." · buttons "Remove" and "Cancel"           |
| Notifications heading | "Emails" · line "We only email what's worth your time."                                                     |

## Mobile notes

- Tabs scroll sideways; the active tab stays in view.
- Forms are one column with full-width fields and a sticky "Save changes" at the bottom.
- The members and invoices tables become stacked rows (name and role; date and amount) that expand for the rest.

## Built in

S3 (company, team, roles, invites), S4.3.6 (Billing tab and portal), S4.4.4 (wording that keeps the two Stripes apart), S13.3 (morning email preferences).
