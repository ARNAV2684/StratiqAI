# Information architecture

Back to the [design index](../../README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

Blocks: S2.3.1–S2.3.5. Where everything lives: the sidebar, the top bar, every page and its URL, how pages connect, the phone layout, the onboarding flow and the admin console.

## 1. Sidebar rooms

Decided in [ADR-0040](../../../decisions/ADR-0040-sidebar-rooms.md).

| Position | Room                | The founder's question                                  |
| -------- | ------------------- | ------------------------------------------------------- |
| Top      | **Home**            | What changed, and am I OK?                              |
| Top      | **Cash & runway**   | How much money do we have, and how long does it last?   |
| Top      | **Revenue**         | How is recurring revenue doing? (The Stripe side)       |
| Top      | **Spending**        | Where does the money go? (The QuickBooks side)          |
| Top      | **Scenarios**       | What if things go better, worse, or I change something? |
| Top      | **Ask**             | Ask the AI CFO anything about my numbers                |
| Bottom   | **Action required** | What needs my attention? (With a count)                 |
| Bottom   | **Connections**     | Are Stripe and QuickBooks connected and up to date?     |
| Bottom   | **Settings**        | Company, team, billing, notifications                   |

The current room is highlighted and marked with `aria-current="page"`.

## 2. Top bar

Above the top bar, on every page of a practice or test company, sits the banner **"Practice company · test data"**. Each page header shows **"Data as of … · Last synced …"**.

| Element                           | Behaviour                                                                                                                                                                                        | Keyboard                                                    | Phone                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ----------------------------------------------- |
| **Search**                        | Finds pages, metrics, customers, vendors, and takes questions for the AI CFO ("Ask the AI CFO: …" is always the last result)                                                                     | Ctrl K or ⌘K opens it; arrows move; Enter opens; Esc closes | A search icon that opens a full-screen search   |
| **Date range**                    | Presets: Last 3 months, Last 6 months, Last 12 months (default), Year to date, All time (24 months). Complete calendar months only. Drives every card on the page. Kept in the URL: `?range=12m` | Opens with Enter or Space; arrows move between presets      | Moves under the page header                     |
| **Compare to previous period**    | A switch beside the date range. Adds the previous period of the same length to every card. Kept in the URL: `&compare=1`                                                                         | Space toggles                                               | Moves under the page header with the date range |
| **Hide numbers** (privacy toggle) | Blurs every number in the app, for screen sharing. One click. Remembered for the next visit                                                                                                      | Space toggles; the state is announced                       | Stays in the top bar                            |
| **Help**                          | Opens help: what each room is for, the vocabulary, how to contact us                                                                                                                             | Enter opens; Esc closes                                     | Inside the sidebar drawer                       |
| **Notifications** (bell)          | Shows the count of open Action required items. Opens a short list of the top items and a link to Action required                                                                                 | Enter opens; Esc closes                                     | Stays in the top bar                            |
| **Profile menu**                  | Company name, Settings, Sign out                                                                                                                                                                 | Enter opens; arrows move; Esc closes                        | Inside the sidebar drawer                       |

URL values for `range`: `3m`, `6m`, `12m`, `ytd`, `all`. A shared link keeps the view.

## 3. Page inventory and URL map

Prototype URLs are the app URLs with `/prototype` in front.

| Page                            | URL in the app            | URL in the prototype                | Room            | Built in sprint |
| ------------------------------- | ------------------------- | ----------------------------------- | --------------- | --------------- |
| Home                            | `/home`                   | `/prototype/home`                   | Home            | S9              |
| Cash & runway                   | `/cash`                   | `/prototype/cash`                   | Cash & runway   | S9              |
| Revenue                         | `/revenue`                | `/prototype/revenue`                | Revenue         | S9              |
| Spending                        | `/spending`               | `/prototype/spending`               | Spending        | S9              |
| Scenarios                       | `/scenarios`              | `/prototype/scenarios`              | Scenarios       | S10             |
| Decisions history               | `/scenarios/decisions`    | `/prototype/scenarios/decisions`    | Scenarios       | S10             |
| Ask (AI CFO)                    | `/ask`                    | `/prototype/ask`                    | Ask             | S11             |
| What I remember                 | `/ask/memory`             | `/prototype/ask/memory`             | Ask             | S12             |
| Action required                 | `/actions`                | `/prototype/actions`                | Action required | S13             |
| Connections                     | `/connections`            | `/prototype/connections`            | Connections     | S6, S7          |
| Settings · Company              | `/settings/company`       | `/prototype/settings/company`       | Settings        | S4              |
| Settings · Team                 | `/settings/team`          | `/prototype/settings/team`          | Settings        | S3              |
| Settings · Billing              | `/settings/billing`       | `/prototype/settings/billing`       | Settings        | S4              |
| Settings · Notifications        | `/settings/notifications` | `/prototype/settings/notifications` | Settings        | S13             |
| Onboarding · Set password       | `/onboarding/password`    | `/prototype/onboarding/password`    | Onboarding      | S3              |
| Onboarding · Welcome            | `/onboarding/welcome`     | `/prototype/onboarding/welcome`     | Onboarding      | S4              |
| Onboarding · Company details    | `/onboarding/company`     | `/prototype/onboarding/company`     | Onboarding      | S4              |
| Onboarding · Plan & card        | `/onboarding/plan`        | `/prototype/onboarding/plan`        | Onboarding      | S4              |
| Onboarding · Connect QuickBooks | `/onboarding/quickbooks`  | `/prototype/onboarding/quickbooks`  | Onboarding      | S7              |
| Onboarding · Connect Stripe     | `/onboarding/stripe`      | `/prototype/onboarding/stripe`      | Onboarding      | S6              |
| Onboarding · Reading your books | `/onboarding/reading`     | `/prototype/onboarding/reading`     | Onboarding      | S6, S7          |
| Onboarding · First look         | `/onboarding/first-look`  | `/prototype/onboarding/first-look`  | Onboarding      | S9              |
| Admin · Overview                | `/admin`                  | `/prototype/admin`                  | Admin console   | S3              |
| Admin · Leads                   | `/admin/leads`            | `/prototype/admin/leads`            | Admin console   | S3              |
| Admin · Lead detail             | `/admin/leads/[id]`       | `/prototype/admin/leads/[id]`       | Admin console   | S3              |
| Admin · Clients                 | `/admin/clients`          | `/prototype/admin/clients`          | Admin console   | S3              |
| Admin · Client detail           | `/admin/clients/[id]`     | `/prototype/admin/clients/[id]`     | Admin console   | S3              |
| Admin · Invites                 | `/admin/invites`          | `/prototype/admin/invites`          | Admin console   | S3              |
| Admin · Sync health             | `/admin/sync`             | `/prototype/admin/sync`             | Admin console   | S6, S7          |
| Design gallery                  | `/design`                 | —                                   | —               | S2              |

Two things are not pages:

- **Drill-down** is a drawer over the current page, addressable as `?drill=<metric>` (for example `/revenue?drill=mrr`).
- **The Ask side panel** opens over any room, addressable as `?ask=1`.

`/settings` redirects to `/settings/company`.

## 4. Navigation diagram

```mermaid
flowchart LR
  SignIn[Sign in] --> Gate{Onboarding finished?}
  Gate -- No --> Onboarding[Onboarding, first unfinished step]
  Gate -- Yes --> Home
  Onboarding --> Home

  subgraph Rooms
    Home --> Cash[Cash & runway]
    Home --> Revenue
    Home --> Spending
    Home --> Scenarios
    Home --> Ask
    Scenarios --> Decisions[Decisions history]
    Ask --> Memory[What I remember]
  end

  subgraph Bottom
    Actions[Action required]
    Connections
    Settings --> Company
    Settings --> Team
    Settings --> Billing
    Settings --> Notifications
  end

  Home -- action preview --> Actions
  Home -- bell --> Actions
  Actions -- fix a connection --> Connections

  Cash -. any number .-> Drill[[Drill-down drawer]]
  Revenue -. any number .-> Drill
  Spending -. any number .-> Drill
  Home -. any number .-> Drill
  Drill -. Ask about this .-> AskPanel[[Ask side panel]]
  Ask -. source chip .-> Drill
```

Every room is one click from every other room through the sidebar. The diagram shows the extra links between them.

## 5. Mobile navigation

Under 768px wide:

- The sidebar becomes a drawer, opened from a menu button at the left of the top bar. It closes on a choice, on Esc and on a tap outside.
- The top bar keeps four things: menu, search icon, the privacy toggle and the bell.
- The date range and "Compare to previous period" move under the page header.
- Help and the profile menu move into the sidebar drawer.
- Metric cards stack in one column. Projected runway and cash come first.
- The drill-down drawer and the Ask side panel become full screen, with a clear close button.
- Tables scroll sideways with the first column pinned.
- Tap targets are at least 44px.
- The banner stays at the top and wraps to two lines if needed.

## 6. Onboarding flow

Eight steps. A stepper at the top shows each step as done, current, skipped or error.

```mermaid
flowchart TD
  Invite[Invite email] --> P[1. Set password]
  P --> W[2. Welcome]
  W --> C[3. Company details]
  C --> B[4. Plan & card, optional]
  B -- Add card --> Q[5. Connect QuickBooks]
  B -- Add a card later --> Q
  Q -- Connected --> S[6. Connect Stripe]
  Q -- Save and finish later --> Paused[Paused: resumes at step 5]
  Q -- Error --> QE[Access denied or timed out]
  QE -- Try again --> Q
  QE -- Save and finish later --> Paused
  S -- Connected --> R[7. Reading your books]
  S -- I do not use Stripe --> R
  S -- Error --> SE[Access denied or timed out]
  SE -- Try again --> S
  SE -- Skip for now --> R
  R -- Ready --> F[8. First look]
  R -- Leave, we'll email you --> Later[Email when ready] --> F
  F --> Home[Home]
```

### Skip and resume rules

| Step                  | Can skip?                                                                   | What happens if skipped                                              | Resume rule                                                                                                                        |
| --------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1. Set password       | No                                                                          | —                                                                    | An expired invite link shows "Ask for a new link"                                                                                  |
| 2. Welcome            | No (one click to continue)                                                  | —                                                                    | Shown once                                                                                                                         |
| 3. Company details    | No                                                                          | —                                                                    | Saved as typed; returns here until complete                                                                                        |
| 4. Plan & card        | Yes: "Add a card later"                                                     | A Medium item appears in Action required: "Add a card for your plan" | Can be finished any time from Settings · Billing                                                                                   |
| 5. Connect QuickBooks | No (required, plan block S4.1.2). "Save and finish later" pauses onboarding | Nothing is skipped: onboarding stays open at this step               | The next sign-in returns here. If the connection is later lost, Cash & runway and Spending show a "Connect QuickBooks" empty state |
| 6. Connect Stripe     | Yes: "I don't use Stripe" or "Skip for now"                                 | Revenue and the MRR card show a "Connect Stripe" empty state         | Can be connected any time from Connections                                                                                         |
| 7. Reading your books | Can be left                                                                 | "We'll email you when it's ready." Progress is shown per source      | Returning shows the live progress, or moves on if finished                                                                         |
| 8. First look         | No (one click to finish)                                                    | —                                                                    | Shown once, then Home                                                                                                              |

More rules:

- **Progress is saved after every step.** On the next sign-in the founder returns to the first unfinished step. Skipped steps count as finished for this purpose.
- **QuickBooks is required** to finish onboarding; Stripe can be skipped. Until a real company is connected, staff can show the practice company, with the "Practice company · test data" banner.
- **If Stripe is skipped,** step 7 reads QuickBooks only and says that Revenue will be empty.
- **Connection errors** have two named states: "Access was not granted" (the founder declined at Intuit or Stripe) and "The connection timed out". Both offer "Try again"; QuickBooks also offers "Save and finish later" and Stripe "Skip for now". The message says what happened in plain English, never a code.
- **A failed first sync** on step 7 shows which source failed, with "Try again", and creates a High item.
- **The two Stripes never mix.** Step 4 (paying for StratiqAI) and step 6 (connecting the founder's own Stripe to read their revenue) are separate screens with different words. Step 4 says "your StratiqAI plan" and "card". Step 6 says "your Stripe account" and "read-only". Neither screen mentions the other.
- The QuickBooks connect button is neutral for now. Intuit's official button replaces it later ([keep vs renovate](../../keep-vs-renovate.md)).

## 7. Admin console map

Only StratiqAI staff (a staff role: admin, sales or support) can enter `/admin`. Client users are bounced. The console has its own look, so staff always know where they are.

```mermaid
flowchart LR
  Overview --> Leads
  Overview --> Clients
  Overview --> Invites
  Overview --> Sync[Sync health]
  Leads --> LeadDetail[Lead detail]
  LeadDetail -- Convert to client and send invite --> Invites
  Clients --> ClientDetail[Client detail]
  ClientDetail --> Invites
  ClientDetail --> Sync
```

| Page              | What staff see                                                                                       | What staff can do                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Overview**      | Counts: new leads, clients in onboarding, invites waiting, failed syncs                              | Jump to each list                                                |
| **Leads**         | List with status (new, contacted, closed-won, lost), search and filter                               | Open a lead                                                      |
| **Lead detail**   | The form answers, notes, status history                                                              | Change status, add a note, "Convert to client" and "Send invite" |
| **Clients**       | List with onboarding progress per company: details, plan, QuickBooks, Stripe, first sync, first look | Open a client                                                    |
| **Client detail** | Onboarding status, connections (connected or not, since when), sync health, team members             | Resend an invite; see sync failures                              |
| **Invites**       | Sent, accepted, expired                                                                              | Resend, revoke                                                   |
| **Sync health**   | Per client: last sync, status, failures                                                              | See the failure message; open the client                         |

**No client numbers by default.** Staff see status, not financials: no cash, revenue, burn or runway appears anywhere in the console. Seeing a client's numbers would need an explicit, logged "View as client" with a reason. That is **not in the V1 design**; the security rule is S3.4.6.
