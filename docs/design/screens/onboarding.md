# Screen spec · Onboarding

Back to the [design index](../README.md) · components: [components.md](../components.md) · direction: [direction.md](../direction.md)

## In Nova's look (S2.3.1, 21 Nov 2026)

Arnav's "go" for P2 (21 Nov 2026) covers onboarding in Nova's look; Nova is the base ("Use the dashboard which we have made as the base as of now"). The screens are designed here and in the clickable practice preview at **`/design/onboarding`**; S4 builds their logic (state, saving, the real connections, billing). How each looks is Arnav's to redirect (E03).

| #   | Step               | What the founder sees                                                                                                                                                                      | Real in      |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| 1   | Set password       | The password and its rules (the existing set-password page, in Nova's look)                                                                                                                | Built (S3.2) |
| 2   | Welcome            | Nova's orb speaking: "Hi, I'm Nova, your AI CFO…", and the ask-only line                                                                                                                   | S4.2         |
| 3   | Company details    | Company name, fiscal year start, currency (US dollars only in V1)                                                                                                                          | S4.2         |
| 4   | Plan and card      | "Arrives later": billing and prices wait for S4.3 and DEC-16                                                                                                                               | S4.3         |
| 5   | QuickBooks         | One read-only connection, with "It never changes anything in QuickBooks"                                                                                                                   | S7           |
| 6   | Stripe             | The same, for Stripe                                                                                                                                                                       | S6           |
| 7   | Reading your books | Live counters from the first load: invoices read, customers found, accounts mapped, ledger lines checked, months loaded, checks passed; "safe to close: we'll email you" (S2.6.19, S4.6.1) | S4.6         |
| 8   | First look         | Home's one sentence ("Your money lasts until …"), two tiles, and the way into the Command Center                                                                                           | S4.2, S9     |

Rules: a stepper shows every step and where the founder is; Back and Continue on every step; nothing is saved in the preview; every figure comes from the run (the practice run until S9). The counters use `ReadingBooks` and the facts' `reading` counts.

**Wired in S4 (24 Nov 2026),** as they are (Arnav: "Wire them as they are (Recommended)"), at `/onboarding/<step>`: welcome, company, plan, quickbooks, stripe, reading, first-look. `/onboarding` resumes at the first step neither done nor skipped. State: `onboarding_progress` (S4.1.1); rules: `apps/app/src/lib/onboarding/steps.ts`. Differences from the preview, all from the S4 plan or Arnav's words:

- **Plan and card:** shows the plan the team set (no prices) and "Adding a card comes later"; Continue passes it as skipped. Billing is set aside (Arnav, 24 Nov: "keep billing part side for now").
- **QuickBooks and Stripe:** practice connections until S7 and S6, with a "Practice connection" chooser (it connects, it fails, I cancel it) so every state shows; the read-only line under the button (S4.6.2); Stripe has "I don't use Stripe".
- **Reading your books:** QuickBooks and Stripe lines plus the counters, counting up to the practice company's counts over about 12 seconds (`lib/onboarding/practice-reading.ts`). The "we'll email you" promise is left out until that email exists (E19).
- **First look:** the practice run's sentence and tiles, labelled as practice numbers, MRR "Not connected" when Stripe was skipped; "Open today's briefing" finishes onboarding and opens Nova's Wake.
- Only the owner and admins move onboarding forward; members and viewers see "Your team is setting up StratiqAI".

---

## The earlier draft (overnight run, 19 Nov 2026), kept until S2.1.9

> **Draft, not frozen.** Produced autonomously by the overnight run on 19 Nov 2026. Specs are frozen only in S2.6.3, after Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Until then the look, the structure, the elements and the data sources below can all change. (The run had marked this "frozen"; Arnav reopened it in stabilization ST2.)

## Purpose

Take a founder from the invite link to their first real numbers in under 15 minutes. Eight short steps, one job per step, and the founder always knows where they are, what is next and what they may skip. The flow rules (skip and resume) are in [ia.md](../archive/2026-11-21/ia.md); the words come from [vocabulary.md](../vocabulary.md).

## Where it lives

| Step                     | App URL                  | Prototype URL                      |
| ------------------------ | ------------------------ | ---------------------------------- |
| 1 Set password           | `/onboarding/password`   | `/prototype/onboarding/password`   |
| 2 Welcome                | `/onboarding/welcome`    | `/prototype/onboarding/welcome`    |
| 3 Company details        | `/onboarding/company`    | `/prototype/onboarding/company`    |
| 4 Plan & card (optional) | `/onboarding/plan`       | `/prototype/onboarding/plan`       |
| 5 Connect QuickBooks     | `/onboarding/quickbooks` | `/prototype/onboarding/quickbooks` |
| 6 Connect Stripe         | `/onboarding/stripe`     | `/prototype/onboarding/stripe`     |
| 7 Reading your books     | `/onboarding/reading`    | `/prototype/onboarding/reading`    |
| 8 First look             | `/onboarding/first-look` | `/prototype/onboarding/first-look` |

`/onboarding` on its own sends the founder to the step they should resume at. In the prototype, a "State" selector on each step switches between the normal, skipped and error states so every state can be reviewed.

## Layout

No sidebar and no top bar: the founder has no rooms yet. A narrow, centred column with the Stepper beside it on desktop.

```
+--------------------------------------------------------------+
| StratiqAI                                   Need help?  Exit |
+----------------+---------------------------------------------+
| Stepper        |  Step 3 of 8                                |
|  (v) Password  |  Tell us about your company                 |
|  (v) Welcome   |  One plain-English line                     |
|  (o) Company   |                                             |
|  ( ) Plan      |  [ form / connect card / progress ]         |
|  ( ) QuickBooks|                                             |
|  ( ) Stripe    |  [Back]               [Skip]  [Continue]    |
|  ( ) Reading   |                                             |
|  ( ) First look|                                             |
+----------------+---------------------------------------------+
```

## Elements

Components receive finished, formatted-ready values from a saved engine run; screens never calculate. Onboarding reads its state from `onboarding_progress` (S4.1.1); only step 8 shows engine numbers.

### Shared

| Element                    | Component from `@stratiq/ui` | Data source                                 | Behaviour                                                                                                 |
| -------------------------- | ---------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Step list                  | Stepper                      | `onboarding_progress` (one status per step) | States: done, current, upcoming, skipped, error. Done and skipped steps are links; upcoming steps are not |
| "Step n of 8" and heading  | PageHeader                   | Static copy                                 | The heading receives focus when a step loads                                                              |
| Back, Skip, Continue       | Button                       | —                                           | Continue is the only primary button. Skip shows only where the step can be skipped                        |
| Error at the top of a step | Banner (tone: bad)           | The failed action's result                  | Says what happened and what to do next; never a code alone                                                |
| Saved confirmation         | Toast (useToast)             | —                                           | "Saved" after each step                                                                                   |

### Step 1 · Set password

| Element                    | Component | Data source | Behaviour                                                                  |
| -------------------------- | --------- | ----------- | -------------------------------------------------------------------------- |
| Email (read-only)          | TextField | The invite  | Shows which account the password is for                                    |
| Password, Confirm password | TextField | —           | Show/hide control. Rules listed under the field and ticked as they are met |
| "Create my account"        | Button    | —           | Disabled until both fields are valid                                       |

Validation copy: "Use at least 12 characters." · "The two passwords don't match." Errors: weak password ("That password is too easy to guess. Try a longer one, or three unrelated words."); expired invite link (full-page ErrorState: "This invite link has expired", "Invite links work for 7 days. Ask the person who invited you for a new one.", button "Request a new link"). Cannot be skipped.

### Step 2 · Welcome

| Element                               | Component                    | Data source | Behaviour          |
| ------------------------------------- | ---------------------------- | ----------- | ------------------ |
| What StratiqAI does, in three lines   | —                            | Static copy | See Copy           |
| The steps ahead and the time it takes | Stepper (compact, read-only) | Static      | "About 10 minutes" |
| "Let's start"                         | Button                       | —           | Goes to step 3     |

Cannot be skipped; it is one click.

### Step 3 · Company details

| Element                                        | Component             | Data source | Behaviour                                                                       |
| ---------------------------------------------- | --------------------- | ----------- | ------------------------------------------------------------------------------- |
| Company name, Legal name, Website              | TextField             | `companies` | Company name required                                                           |
| Stage, Team size, Fiscal year starts, Timezone | Select                | `companies` | Timezone is pre-filled from the browser; it sets when the morning email arrives |
| Currency                                       | TextField (read-only) | Fixed: USD  | Note under it: "StratiqAI V1 works in US dollars only."                         |

Validation copy: "Enter your company name." · "That doesn't look like a web address." Required; cannot be skipped.

### Step 4 · Plan & card (optional): "Pay for StratiqAI"

This is StratiqAI's own billing. It never mentions the founder's Stripe data and shares no code or wording with step 6.

| Element                   | Component          | Data source                                                      | Behaviour                                     |
| ------------------------- | ------------------ | ---------------------------------------------------------------- | --------------------------------------------- |
| The plan your team agreed | — (card)           | `billing_*` tables (StratiqAI's plan for this company; ADR-0100) | Plan name, price, what is included. Read-only |
| "Add a card"              | Button             | Billing checkout                                                 | Opens the card form                           |
| "Skip for now"            | Button (secondary) | —                                                                | Marks the step skipped                        |

Error: card declined (Banner: "Your card was declined. Nothing was charged. Try another card, or skip this for now."). Skipped state: the Stepper shows "Skipped"; later, Action required carries a Medium item "Add a card for your StratiqAI plan" and Settings → Billing shows "No card on file".

### Step 5 · Connect QuickBooks

| Element              | Component                               | Data source       | Behaviour                                                                                                                |
| -------------------- | --------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| "Connect QuickBooks" | ConnectButton (`provider="quickbooks"`) | Connection status | A neutral button for now. TODO: replace with Intuit's official "Connect to QuickBooks" button and follow its brand rules |
| What we read and why | — (list)                                | Static            | Accounts, transactions, profit and loss, 24 months. "Read-only. StratiqAI never changes your books."                     |
| Connection state     | StatusPill                              | `connections`     | Connecting, Connected, Failed, Cancelled                                                                                 |

Errors: access denied ("QuickBooks didn't give us access. You need to be an admin of the QuickBooks company. Try again, or ask your admin to connect it."); cancelled ("You closed the QuickBooks window before finishing. Nothing was connected."). Required: there is no skip, only "Save and finish later", which leaves the step current and resumes here.

### Step 6 · Connect Stripe: "Let StratiqAI read your Stripe"

This is the founder's own Stripe, read for revenue. It never mentions the StratiqAI plan or a card.

| Element              | Component                           | Data source       | Behaviour                                     |
| -------------------- | ----------------------------------- | ----------------- | --------------------------------------------- |
| "Connect Stripe"     | ConnectButton (`provider="stripe"`) | Connection status | One click, then Stripe's own approval page    |
| What we read and why | — (list)                            | Static            | Customers, subscriptions, invoices. Read-only |
| "I don't use Stripe" | Button (secondary)                  | —                 | Marks the step skipped                        |

Error: connection timed out ("Stripe took too long to answer. Nothing was connected. Try again."). Skipped state: the Stepper shows "Skipped"; the Revenue room shows an EmptyState "Stripe is not connected" with a "Connect Stripe" button, and the MRR card on Home shows "Not connected".

### Step 7 · Reading your books

| Element               | Component         | Data source             | Behaviour                                                                                   |
| --------------------- | ----------------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| QuickBooks progress   | — (progress list) | Sync job events         | Three lines: Accounts, Transactions, 24 months of history. Each is waiting, loading or done |
| Stripe progress       | — (progress list) | Sync job events         | Three lines: Customers, Subscriptions, Invoices. Hidden if Stripe was skipped               |
| Safe-to-close note    | —                 | Static                  | "You can close this page. We'll email you when it's ready."                                 |
| "See your first look" | Button            | First engine run exists | Appears when the first run is saved                                                         |

Error: sync failed for one source (Banner: "We couldn't finish reading Stripe. Your QuickBooks numbers are ready. We'll keep trying Stripe, and you can retry now.", buttons "Retry Stripe" and "Continue with QuickBooks only"). Cannot be skipped, but the founder may leave; resume lands here.

### Step 8 · First look

| Element             | Component           | Data source                              | Behaviour                                               |
| ------------------- | ------------------- | ---------------------------------------- | ------------------------------------------------------- |
| Cash                | MetricCard with Num | Available Cash (latest run)              | Example: $412,600                                       |
| Projected runway    | MetricCard with Num | Projected Cash Runway, Base (latest run) | Example: "Cash runs out in November 2027 (13 months)"   |
| MRR                 | MetricCard with Num | MRR (latest run)                         | Example: $17,200. "Not connected" if Stripe was skipped |
| Short tour (4 tips) | —                   | Static                                   | Sidebar rooms, cards, click any number, Ask             |
| "Go to Home"        | Button              | —                                        | Marks onboarding complete and opens `/home`             |

Example values are from the prototype's mock data.

## States

| State        | What the founder sees                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Empty        | Not applicable: every step has content. A fresh invitee starts at step 1                                                             |
| Loading      | Skeleton in the form area; the Stepper shows at once                                                                                 |
| Partial data | Step 7 with one source done and one failed or skipped; step 8 with MRR "Not connected"                                               |
| Error        | Banner at the top of the step, as listed per step. The founder's entries are kept                                                    |
| Skipped      | Stepper label "Skipped" in muted text with a dash icon, never a tick. Skipped steps can be opened again from Settings or Connections |
| Resume       | Signing in again lands on the first step that is neither done nor skipped                                                            |

## Copy

| Where          | Text                                                                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Step 1 heading | "Set your password"                                                                                                                                            |
| Step 2 heading | "Welcome to StratiqAI"                                                                                                                                         |
| Step 2 lines   | "See your cash and how long it lasts." · "Know your revenue and spending without a spreadsheet." · "Ask your AI CFO anything, answered from your own numbers." |
| Step 3 heading | "Tell us about your company"                                                                                                                                   |
| Step 4 heading | "Pay for StratiqAI" · line: "This is your StratiqAI plan. You can add a card now or later."                                                                    |
| Step 5 heading | "Connect QuickBooks" · line: "So we can read your books. We never change them."                                                                                |
| Step 6 heading | "Let StratiqAI read your Stripe" · line: "So we can show your MRR and customers. We never charge or change anything."                                          |
| Step 7 heading | "We're reading your books" · line: "This usually takes a few minutes."                                                                                         |
| Step 8 heading | "Here's your first look"                                                                                                                                       |

## Mobile notes

- The Stepper collapses to "Step 3 of 8 · Company details" with a progress bar; tapping it opens the full list.
- Buttons are full width and stacked: Continue first, Skip second, Back as a text link.
- Connect steps open the provider in the same tab and return to the same step.

## Built in

S4.1 (state and rules) and S4.2 (screens), 24 Nov 2026. S4.3 (plan and card) set aside. S6 and S7: real connections (practice ones until then). Flow tested end to end in `e2e/s4-onboarding.spec.ts` (S4.5.1).
