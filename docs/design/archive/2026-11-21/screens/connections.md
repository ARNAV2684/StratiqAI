# Screen spec · Connections (S2.5.6)

Back to the [design index](../../../README.md)

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

Show where the numbers come from and whether they are fresh. Two sources in V1: QuickBooks (the books) and Stripe (the founder's own revenue data). The founder can see the status of each, refresh now, reconnect or disconnect. StratiqAI reads and never writes.

The Stripe on this page is the founder's own Stripe, read for revenue. Paying for StratiqAI is a different thing and is **not** here: it is under Settings → Billing ([settings.md](../../../screens/settings.md)). The two are never shown together.

## Where it lives

|                        | URL                                                      |
| ---------------------- | -------------------------------------------------------- |
| App                    | `/connections`                                           |
| Prototype              | `/prototype/connections`                                 |
| Return from a provider | `/connections?connected=quickbooks` or `?error=<reason>` |

## Layout

```
+---------+----------------------------------------------------+
| Sidebar | Connections                                        |
|         | StratiqAI reads your data. It never changes it.    |
|         | +- QuickBooks -----------+ +- Stripe --------------+|
|         | | [Connected]            | | [Needs attention]     ||
|         | | Northwind Labs, Inc.   | | Northwind Labs        ||
|         | | Last synced 19 Nov,    | | Last synced 17 Nov    ||
|         | |   6:04 am              | | Last night's sync     ||
|         | | Reads: accounts, ...   | |   failed              ||
|         | | [Refresh now]  [...]   | | [Reconnect] [Refresh] ||
|         | +------------------------+ +-----------------------+|
|         | +- Sync history -----------------------------------+|
|         | | When | Source | Result | Rows | Took             ||
|         | +--------------------------------------------------+|
+---------+----------------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. This page reads connection and sync records, not engine metrics; row counts come from the sync log.

| Element         | Component from `@stratiq/ui`               | Data source                                                                                   | Behaviour                                                                                                                                       |
| --------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Page header     | PageHeader                                 | —                                                                                             | "Connections" with the read-only line                                                                                                           |
| QuickBooks card | — (card), StatusPill                       | `connections` (QuickBooks): status, company name, connected by, connected on, last synced     | Status pill: Connected, Needs attention, Not connected, Syncing                                                                                 |
| Stripe card     | — (card), StatusPill                       | `connections` (Stripe data): the same fields                                                  | Titled "Stripe" with the sub-line "Your revenue data"                                                                                           |
| What we read    | — (list inside each card)                  | Static                                                                                        | QuickBooks: accounts, transactions, profit and loss, 24 months. Stripe: customers, subscriptions, invoices                                      |
| Connect         | ConnectButton                              | —                                                                                             | Shown when Not connected. QuickBooks: neutral button for now (TODO: Intuit's official "Connect to QuickBooks" button). Stripe: "Connect Stripe" |
| Refresh now     | Button                                     | Starts a sync job                                                                             | Disabled while Syncing; the pill changes to Syncing with a progress line ("Reading invoices…")                                                  |
| Reconnect       | Button                                     | Starts the provider's approval again                                                          | Primary action when Needs attention                                                                                                             |
| Disconnect      | Button (in a "More" menu) → confirm dialog | —                                                                                             | Keeps the data already read; stops new syncs                                                                                                    |
| Problem line    | Banner (inline, bad or warning tone)       | Last sync error, in plain English                                                             | Shown inside the card when Needs attention, with a link to the matching Action required item                                                    |
| Sync schedule   | — (muted text)                             | Static                                                                                        | "Syncs every night, and whenever you press Refresh now."                                                                                        |
| Sync history    | DataTable, StatusPill                      | Sync log: started, source, result, rows read, duration, trigger (nightly, manual, first load) | Filter chips "QuickBooks", "Stripe", "Failed". Pagination. A failed row expands to show the reason                                              |
| Skipped Stripe  | — (inside the Stripe card)                 | `onboarding_progress`                                                                         | "You told us you don't use Stripe." with "Connect Stripe" if that changes                                                                       |

## States

| State                           | What the founder sees                                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Empty (nothing connected)       | Both cards show "Not connected" with their ConnectButton; history shows "No syncs yet."                                      |
| Loading                         | Two card Skeletons and five history rows                                                                                     |
| Syncing                         | Pill "Syncing", progress line, "Refresh now" disabled. The rooms keep showing the last saved run                             |
| Needs attention: access expired | "QuickBooks asked us to sign in again. Your numbers are as of 17 Nov." · "Reconnect"                                         |
| Needs attention: sync failed    | "Last night's sync failed. We'll try again tonight, or you can refresh now."                                                 |
| Partial: one connected          | The connected card is normal; the other shows "Not connected". Rooms that need the missing source show their own empty state |
| Just connected                  | Toast: "QuickBooks connected. We're reading your books."                                                                     |
| Connection refused              | Banner: "QuickBooks didn't give us access. You need to be an admin of the QuickBooks company."                               |
| Error                           | ErrorState: "We couldn't load your connections" · "Try again"                                                                |

Broken connections never wipe data: the last synced numbers stay, with a "data may be out of date" notice across the app.

## Copy

| Where              | Text                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Page line          | "StratiqAI reads your data. It never changes it."                                                                                          |
| QuickBooks card    | Title "QuickBooks" · sub-line "Your books: cash, spending, profit and loss"                                                                |
| Stripe card        | Title "Stripe" · sub-line "Your revenue data: MRR, customers, subscriptions"                                                               |
| Status words       | "Connected" · "Needs attention" · "Not connected" · "Syncing"                                                                              |
| Last synced        | "Last synced 19 Nov 2026, 6:04 am"                                                                                                         |
| Disconnect confirm | "Disconnect QuickBooks? We keep what we've already read, but your numbers will stop updating." · buttons "Disconnect" and "Keep connected" |
| Billing pointer    | "Looking for your StratiqAI plan or card? That's in Settings → Billing."                                                                   |
| History heading    | "Sync history" · columns "When", "Source", "Result", "Rows read", "Took"                                                                   |

## Mobile notes

- The two cards stack; the status pill and last-synced line come first.
- Sync history shows When, Source and Result; the rest appears when a row is expanded.
- Connecting opens the provider in the same tab and returns here.

## Built in

S6 (QuickBooks connection and sync), S7 (Stripe data connection and sync), S9.5.1 (states), S13.1 (failed-sync and stale-data items). The two Stripes are kept apart by S4.4.
