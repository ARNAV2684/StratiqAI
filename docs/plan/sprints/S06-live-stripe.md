> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S06-live-stripe.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S6 · Live Stripe

[Master plan](../README.md) · [All sprints](README.md) · previous: [S5](S05-one-shape-for-data.md) · next: [S7](S07-live-quickbooks.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Live Stripe: the founder clicks once to connect their Stripe; 24 months of history load; new changes arrive every night and on "Refresh now". Raw first, then cleaned.

## Where it stands (27 Nov 2026)

**Done** on the practice sandbox's read-only key (Arnav, 27 Nov), in six chunks: A the Stripe library back (#405), B raw → cleaned (#406), C the stores on the database (#407), D the sync jobs, webhook and Refresh now (#408), E the live Connections row (#409), F the checks and the MRR comparison ($17,200 = Stripe's). Left open (one-click connect for the owner's platform account, the onboarding step for S4, and more): the end of this page.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S4](S04-onboarding-and-billing.md), [S5](S05-one-shape-for-data.md) |
| **Needs from outside** | A Stripe platform account with Connect turned on (S0.2.2), from Arnav or the owner. |
| **Sprints that need this one** | [S9](S09-dashboard-on-real-numbers.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md), [S16](S16-first-real-founder.md) |
| **Note** | If the Connect account isn't ready when the walk reaches S6, the recommended flow suggests S8 → S9 → S10 first (Arnav decides). |

## Background (from Phase 3 · Data in (S5, S6, S7))

The rule for this whole phase: **store an exact raw copy first, then build a cleaned copy from it.** Never clean before storing. QuickBooks data is tidy in format but raw in meaning: uncategorised spending, the same payout recorded twice, transfers between the company's own accounts, edits and deletions made months later. Stripe data is cleaner, but it has test-mode records, refunds, fees and annual plans that need care.

## The plan: goal, demo, chunks and blocks

**Goal:** one click connects a Stripe account. 24 months of history load, changes arrive every night and on "Refresh now", and the cleaned Stripe tables hold everything MRR, ARR and churn need.

**Done when (demo):**
1. In onboarding, "Connect Stripe" opens Stripe, the founder approves read-only access, and they land back on our page as connected.
2. The first load of the sandbox's 24 months completes with live progress on the "reading your books" screen.
3. Changing a subscription in the sandbox shows up after "Refresh now", and after the nightly run.
4. "Last synced at" is correct, and a broken connection shows "may be out of date" plus a reconnect button.
5. The MRR inputs reconcile with the MRR on Stripe's own Billing overview, or the difference is explained (the familiarity trap).

**Sections:** §4. **Depends on:** S4 (onboarding steps), S5 (schema), S0.5.1 (method).

### S6.1 · One-click connect

| ID | Block | Done when |
|---|---|---|
| S6.1.1 | `BE` Start and callback routes for the method chosen in DEC-08 (state parameter, CSRF protection, error handling) | The round trip works on the sandbox |
| S6.1.2 | `BE` `SEC` Store the connected account ID and any tokens encrypted (DEC-07); never in logs or the browser | Secret scan + log check pass |
| S6.1.3 | `BE` Disconnect: revoke access at Stripe, mark the connection disconnected, keep the data marked "disconnected" | Works and is logged |
| S6.1.4 | `FE` Connect states wired to the real flow (connecting, connected, failed, cancelled, reconnect) | Matches the S2 spec |
| S6.1.5 | `DOC` Connect sequence diagram and a runbook for testing with the sandbox | Docs merged |

### S6.2 · First load (24 months)

| ID | Block | Done when |
|---|---|---|
| S6.2.1 | `BE` Job: list and page through customers, products, prices, subscriptions, invoices + lines, charges, refunds, payouts, balance transactions, disputes, credit notes | All objects land in `raw_records` |
| S6.2.2 | `BE` Steps that resume after a failure (cursor saved per object type); pacing within Stripe's rate limits | A killed job resumes where it stopped |
| S6.2.3 | `BE` Progress events per object type to the "reading your books" screen and the admin console | Live progress shows |
| S6.2.4 | `BE` Email the founder when the first load finishes (if they left the page) | Email arrives |

### S6.3 · Keep fresh

| ID | Block | Done when |
|---|---|---|
| S6.3.1 | `BE` `POST /api/webhooks/stripe-data` for connected-account events: signature check, idempotent by event ID, ordering-safe | Test events are processed once |
| S6.3.2 | `BE` Nightly catch-up from Stripe's events list since the last sync (covers missed webhooks) | Missed events are recovered |
| S6.3.3 | `BE` "Refresh now" (rate-limited per company) | Button triggers a sync |
| S6.3.4 | `BE` Schedule: one sync per company per night, in the company's timezone, after which an engine run is queued | Runs nightly locally |

### S6.4 · Raw → cleaned

| ID | Block | Done when |
|---|---|---|
| S6.4.1 | `BE` Mappers from raw Stripe objects to the cleaned tables (amounts in cents, currency, service periods, discounts) | Unit tests on fixtures |
| S6.4.2 | `BE` Edits create a new version; deletes and voids are marked, never erased | Tests prove history is kept |
| S6.4.3 | `BE` Flag test-mode records (they are ignored in sums for real companies, and counted for the practice company via its test-company setting) | Tests for both settings |
| S6.4.4 | `BE` Non-USD rows stored, flagged and left out of sums | Test proves exclusion |

### S6.5 · Sync status and health

| ID | Block | Done when |
|---|---|---|
| S6.5.1 | `BE` Sync log per run (counts, duration, errors) and "Last synced at" per connection | Shown in Connections |
| S6.5.2 | `BE` A failed sync or broken connection creates a High item (consumed by S13) and keeps the last good data | Test covers both |
| S6.5.3 | `FE` Connections page: status like Stripe's own app pages (connected, last synced, Refresh now, reconnect, disconnect) | Matches the S2 spec |

### S6.6 · Tests and the familiarity check

| ID | Block | Done when |
|---|---|---|
| S6.6.1 | `TEST` Connector unit tests on recorded fixtures (no network in CI) | Green in CI |
| S6.6.2 | `TEST` A sandbox end-to-end run (local, on demand): connect → first load → change → refresh | Script documented |
| S6.6.3 | `TEST` Compare our MRR inputs with the MRR on Stripe's Billing overview for the sandbox; write down every reason they may differ (annual plans, discounts, timing) | `docs/data/stripe-mrr-reconciliation.md` |

## The walk: briefing, Arnav's words, what was done

### S6 · Live Stripe — briefing (27 Nov 2026)

Opened on Arnav's "Move to next sprint" (27 Nov), after S5 closed.

#### In one line

A founder connects their Stripe with one click, and their real revenue data (24 months, then every night) lands in the tables S5 built.

#### What this sprint delivers

At the end: in onboarding, "Connect Stripe" opens Stripe's own approval page; the founder approves read-only access and comes back connected. The last 24 months load (customers, subscriptions, invoices, charges, refunds, payouts…) with live progress on "Reading your books". After that, changes arrive by webhook, every night, and on "Refresh now". Raw copies first, then the cleaned rows MRR, ARR and churn are worked out from. Connections shows "Last synced", and a broken connection says "may be out of date" with a reconnect button. Our MRR inputs are checked against the MRR on Stripe's own Billing page.

#### What already exists (parked on `parked/s6-s7-connectors`, draft #378, checked 27 Nov)

A library with tests, fixed in stabilization: the Connect OAuth start and callback logic with a CSRF-safe state; a credentials interface that reads the practice sandbox with `STRIPE_DATA_SANDBOX_KEY` until the platform account exists (ADR-0022); the 24-month first load that pages through every object type and resumes after a failure; the nightly catch-up from Stripe's events list; disconnect; the webhook signature check; progress events; a "Refresh now" limiter; redaction so tokens never reach logs. It stores into in-memory stand-ins, not the database (ADR-0070).

#### What's missing

1. **Wire the library to S5's tables**: database-backed stores for connections, sync runs and the raw store; tokens kept encrypted (ADR-0021).
2. **Raw → cleaned** (S6.4): turn raw Stripe objects into the cleaned rows (cents, service periods, discounts, versions, test-mode and non-USD flags). Not in the parked code.
3. **Routes and jobs**: connect start/callback, disconnect, the data webhook doing real work, the first load, nightly and "Refresh now" as background jobs.
4. **Screens**: the connect states in onboarding (S4's screens, in parked #402) and the Connections page (S2's Nova screen).
5. **Checks**: fixture tests with no network in CI, an on-demand sandbox run, and the MRR comparison with Stripe's Billing page.

#### What blocks it

- **The Stripe platform account with Connect turned on** (S0.2.2): still empty (`STRIPE_CONNECT_CLIENT_ID`, `STRIPE_PLATFORM_SECRET_KEY`). Without it, the one-click connect (S6.1) can't be tested; everything else can run on the practice sandbox's read-only key.
- **S4 is parked** (#402): the onboarding connect step lives there.

#### Recommended order

S6.4 raw → cleaned (on fixtures) → database-backed stores → first load, nightly and "Refresh now" on the sandbox key → sync status and Connections → the one-click connect once the platform account exists → onboarding wiring once S4 is merged → the MRR comparison.

The recommended flow (09) allows going S8 → S9 → S10 first if the accounts aren't ready; Arnav decides.

#### What Arnav needs to decide or provide

- Who sets up the Stripe platform account with Connect (a separate StratiqAI Stripe account, test mode).
- Build S6 now on the sandbox key, or go to S8 (the engine) first.

#### Arnav's words

- 27 Nov, answered as multiple choice:
  - Stripe platform account with Connect: **"Wait for the owner"**. The one-click connect (S6.1 round trip) waits for it; it goes on the owner's list.
  - Order: **"Build S6 now (Recommended)"**. Everything that runs on the practice sandbox's read-only key is built now; one-click connect when the account exists; the onboarding step when S4 (#402) is merged.
- Not built yet: waits for "go". 27 Nov: Arnav takes S6 to a fresh session (lesson E06); this page is that session's starting point.
- 27 Nov, the build session's opening message: "the Stripe Connect platform account waits for the owner; build S6 now on the practice sandbox's read-only key (STRIPE_DATA_SANDBOX_KEY). Never write to that sandbox." S4 stays parked (#402): "Leave it alone." Rules: "anything I see on screen, show me running first. Never merge on red CI. Database changes go through CI first, then to the cloud, following docs/runbooks/supabase.md." Build "one chunk at a time and show me each before the next."

#### The build session's order (27 Nov, second session; waits for "go")

Checked 27 Nov: `main` deleted `packages/connectors` when it was parked (ST5, `3057b69`), after the point the parked branch shares with `main`. A plain merge of `parked/s6-s7-connectors` would bring back only the 18 files changed since and leave the other ~48 deleted. So chunk A restores the files from the parked branch explicitly. The parked branch is also 83 commits behind `main`.

| Chunk | What | On screen? |
|---|---|---|
| **A** · The library comes back | New branch off `main`; restore `packages/connectors` (the Stripe and shared parts; QuickBooks stays parked for S7: Arnav, 27 Nov, multiple choice, "Stripe part only (Recommended)") and its docs/ADRs from the parked branch; checks green in CI | No |
| **B** · Raw → cleaned (S6.4) | Mappers from raw Stripe objects to S5's cleaned Stripe tables: cents, service periods, discounts, new versions on edits, voids and deletes marked, test-mode and non-USD flags. Tests on the practice company's recorded raw files, no network | No |
| **C** · Database-backed stores | Connections, sync runs and the raw store on S5's tables, tokens encrypted (ADR-0021). Any table change goes as a migration through CI first, then to the cloud per `docs/runbooks/supabase.md` | No |
| **D** · Background jobs | First load (24 months), nightly catch-up and "Refresh now" as jobs that only **read** the sandbox with `STRIPE_DATA_SANDBOX_KEY`; the data webhook doing real work, tested with locally signed test events (no webhook endpoint is ever created in the sandbox) | No |
| **E** · Sync status and Connections (S6.5) | "Last synced", sync log, "may be out of date" + reconnect, the Connections page in Nova's look | **Yes:** shown running first, Arnav directs |
| **F** · Checks (S6.6) | Fixture tests in CI, an on-demand sandbox run script, `docs/data/stripe-mrr-reconciliation.md` | No |

Waits: the one-click connect round trip (S6.1) for the owner's platform account; the onboarding connect step for S4 (#402). Demo step 3 ("change a subscription in the sandbox") can't run on a read-only sandbox; it waits for a test account of our own under the platform account.

#### Done after "go"

- **27 Nov, chunk A · the library comes back** (Arnav: "go"). Branch `s6-a-connectors-back` off `main`. Restored from `parked/s6-s7-connectors`: `packages/connectors` (the Stripe data part, the shared helpers and the Stripe test fakes), `docs/architecture/connectors.md` (QuickBooks sections replaced by a note) and `docs/runbooks/stripe-data.md`. Left parked: `src/quickbooks/`, the QuickBooks test fakes, `runbooks/quickbooks.md`, the `./quickbooks` export. The app still uses its own copy of the webhook signature check until chunk D wires the route. Local checks green: format, lint (walls clean), typecheck, every unit test (74 in the connectors). gitleaks on the branch: no leaks (after Docker was started; Arnav asked why Docker is needed: it runs the same gitleaks CI uses, without installing it on Windows). **Merged 27 Nov: [#405](https://github.com/ARNAV2684/StratiqAI/pull/405), CI green (13 min 41 s).**
- 27 Nov, Arnav: "Docker is ready. Start the check, push it, and merge it. After merging it, start and go for chunks B and C." (His "go" for B and C.)
- **27 Nov, chunk B · raw → cleaned (S6.4)**. Branch `s6-b-raw-to-cleaned`. `packages/connectors/src/stripe-data/clean.ts`: pure functions from raw Stripe copies to the ten `stripe_*` row types, reading both the older shape and the pinned `2026-10-28.endive` shape (checked against one real invoice and subscription from the sandbox, GET only, field names only). The practice company's raw files are cleaned and compared row for row with its answer key (`fixtures/practice-company/canonical/`): all ten tables match. Also: newest version and `deleted_at` from the raw history (a deletion stub keeps the last full content), void invoices kept, a line with an unknown price reported instead of guessed, `countsInSums` (test mode counts only for the practice company; non-USD never) and the two "Action required" items. 22 new tests. Loose ends handed to chunk D: discounts must be expanded for `discount_percent_off`, and a balance transaction's payout comes from listing each payout's transactions. First CI run red on the two on-and-off sign-in tests only (`app-auth.spec.ts`); the baseline showed `main` failed on the same two that morning, so the failed job was re-run once (lesson E28) and passed. **Merged 27 Nov: [#406](https://github.com/ARNAV2684/StratiqAI/pull/406).**
- **27 Nov, chunk C · the connector stores on the database** (S6.1.2, S6.2.2, S6.3.1). Branch `s6-c-connector-stores`, PR [#407](https://github.com/ARNAV2684/StratiqAI/pull/407). Migration `connector_stores`: `raw_records` gets `deleted` and `source_timestamp`, and its "same content stored once" key is dropped (content can return to an earlier copy; one row per version stays unique); `connections` gets `method`, `external_account_hash` (a fingerprint, never the account ID), `livemode`, `disconnected_at`; new `sync_cursors` and `processed_events` (server only); connection secrets in Supabase Vault through three functions only the server's key may call. **CI first:** the migration's pgTAP tests (0014, plus a row in 0011), the practice load and the schema lint passed on #407's first run (18 min 9 s). **Then the cloud:** applied as `20261127013731`, the repo file renamed to match, types regenerated from the cloud; advisors: two INFO notes on the server-only tables (deliberate), nothing new to fix. Then the adapters in `@stratiq/db/connectors` (raw store, cursors, events, Vault secrets, the connection row, sync runs, the cleaned-row writer) and a CI step that runs them against CI's throwaway database only. The store tests (6) passed on that database. **Merged 27 Nov: [#407](https://github.com/ARNAV2684/StratiqAI/pull/407), CI green (16 min 15 s).** The repo copy of this page and PROGRESS.md catch up in chunk D's PR.
- 27 Nov, Arnav: "go" (chunk D). Asked where the sandbox's data goes (the sandbox's 12 customers and one day of history differ from the practice company's 24 months), multiple choice: **"A new test company (Recommended)"**, a second test company "Sandbox Co"; Practice Co stays as it is.
- **27 Nov, chunk D · the sync jobs** (S6.2.1–S6.2.3, S6.3.1–S6.3.4). Branch `s6-d-sync-jobs`. `packages/jobs/src/stripe-data/sync.ts`: the steps of one sync (plan; first load one object type at a time, or the catch-up from Stripe's events, falling back to a first load after a 30-day gap; payouts linked to their balance transactions; the cleaned rows rebuilt from the raw store). Three background jobs: `stripe-data-sync` (one at a time per company), `stripe-data-changed` (after a webhook, at most once a minute), `stripe-data-nightly` (hourly; 2 a.m. in each company's timezone, then asks for an engine run for S8). The data webhook now does real work (signature, the company by account fingerprint, the event stored once, cleaned rows rebuilt); the app's copy of the signature check is gone. `POST /api/connections/stripe/refresh` for "Refresh now" (5 minutes apart, 12 a day; the button comes in chunk E). Subscriptions are read with discounts expanded. **Live run on the sandbox, read only, into Sandbox Co** (`pnpm stripe:sandbox-sync`): 12 customers, 4 products, 4 prices, 12 subscriptions (10 active, 2 cancelled), 12 invoices ($34,000.00 paid), 12 charges, 12 balance transactions ($1,159.60 fees), the same as the S0.5.5 inventory; nothing failed cleaning; Practice Co untouched (712 raw Stripe copies). A second run caught up from Stripe's events: 0 events, nothing stored twice. The jobs themselves were not run through the job runner here: the script runs their same steps in one process. Not done in D: the "first load finished" email (S6.2.4), left for later. **Merged 27 Nov: [#408](https://github.com/ARNAV2684/StratiqAI/pull/408), CI green on the first run (17 min 9 s).**

#### Chunk E · briefing (27 Nov, before any build)

Shown running to Arnav first (27 Nov, Arnav: "Yes, show me"): the Connections page as it is today, Nova's screen from S2 (`/connections`, and `/design/app/connections` in the practice tour). Top to bottom: the title "Where your numbers come from", the read-only line, "How your data flows" (four panels), a "Connected" table with a QuickBooks row and a Stripe row (both "Read-only", "Last read" = the practice run's date, a footnote saying practice numbers stand in until S6 and S7), and "Coming later" (bank feeds, Xero, payroll, Slack, Nova from your own AI).

What chunk E changes (S6.5.1–S6.5.3), signed-in app only; the practice tour keeps its practice numbers:
- The Stripe row shows the company's real connection: a status chip, "Last synced" with the time, and the last sync's result.
- A "Refresh now" button that calls the endpoint from chunk D and shows its plain-English answer ("You can refresh again in 4 minutes").
- A broken or failed sync shows "May be out of date" with what to do, and keeps the last good data (S6.5.2).
- While the first load runs: what is being read and how many so far.
- Disconnect (with a confirmation) and Reconnect. One-click reconnect waits for the owner's platform account.
- The QuickBooks row stays as it is until S7.

Arnav's direction, 27 Nov, multiple choice:
- Where Stripe's live status goes: **"In the Stripe row (Recommended)"**. The existing "Connected" table stays; the Stripe row's chip becomes the real status, "Last read" becomes "Last synced" with the time, and "Refresh now" sits at the end of that row.
- While the first load runs: **"What's read so far (Recommended)"**. A short line under Stripe that updates ("Reading invoices… 1,240 so far"), then "Done".
- Disconnect: **"Yes, with a confirm (Recommended)"**. A small "Disconnect" link that asks "Disconnect Stripe? Your numbers stop updating." before anything happens.
- 27 Nov, Arnav: "go" (chunk E, as directed); after a session restart: "go for chunk E".

**Done after "go", chunk E** (branch `s6-e-connections`): the Stripe row of the "Connected" table is live on the signed-in Connections page. The chip shows the real status (Connected, Reading, Refreshing, May be out of date, Disconnected, Not connected); "Last synced" has the date and time in the company's timezone; "Refresh now" sits at the end of the row and shows the plain-English answer when it's too soon; a line under the row says what the last sync did, or, while the first load runs, "Reading invoices… 1,240 so far" (it checks every 3 seconds); "May be out of date" says why and that the numbers use the last good data (a failed sync, a broken connection, or no sync for 36 hours, S6.5.2); "Disconnect" (owners and admins) asks "Disconnect Stripe?" first, then revokes, deletes the secret and keeps the data. New: `GET /api/connections/stripe/status`, `POST /api/connections/stripe/disconnect` (audit-logged). The QuickBooks row is unchanged; the practice tour keeps its practice row, and `/design/app/connections?stripe=<state>` shows each state on made-up facts. Shown running before merge; a flaw found and fixed while checking: the confirm box sat inside the table (invalid HTML), now drawn on the page body. Not yet: the High "Action required" item for a failed sync (S6.5.2's list arrives in S13); nobody can see the signed-in page with real data until a login exists for Sandbox Co. PR [#409](https://github.com/ARNAV2684/StratiqAI/pull/409): first CI run red on the two on-and-off sign-in tests only. The rooms test passed the Connections page and ran out of its 60 seconds at "Sign out", as on `main` that morning; this page's two database reads may use a little of that budget (E27). The invite test never opens the page. Failed job re-run once (E28); the merge also waits for Arnav's look. The re-run failed again on the same two tests. `main` is red on them too: its runs after the #407 and #408 merges failed on exactly those two (lesson E29). Stopped: no merge until Arnav decides how the two tests get fixed.
- 27 Nov, Arnav, on the two failing sign-in tests (asked where `e2e/app-auth.spec.ts` is used, then chose): "Wherever there is an auth issue or signing issue, remove it. In the later flow, also remove it. Wherever, in the whole flow, there are security unit tests, the whole workflow test is going, so keep that. That is the good thing to have. For this one, for the two failing tests, keep it marked, but merge the PR." Read as: the 11-room walk and the teammate invite are marked "to fix" (`test.fixme`, with an issue) and no longer block CI; the same is done later for any sign-in test that fails for reasons unrelated to the change; the security tests (database tests, unit tests and the file's 4 passing sign-in browser checks; it has 6 tests, not 7 as first said) keep running; then chunk E (#409) is merged.
- 27 Nov, Arnav: "After merging, do Sprint 6F, complete that, and merge that. After merging and having a green signal of chunk E and chunk F, start and go for Sprint 7." (His "go" for chunk F, and his word to close S6 and start S7 once E and F are merged and green.)

**Chunk E merged 27 Nov: [#409](https://github.com/ARNAV2684/StratiqAI/pull/409)**, after the two sign-in tests were marked to fix ([#411](https://github.com/ARNAV2684/StratiqAI/pull/411), issue [#410](https://github.com/ARNAV2684/StratiqAI/issues/410)); both green (15 min 19 s and 17 min 5 s).

**Done after "go", chunk F · the checks** (S6.6; branch `s6-f-checks`):
- S6.6.1: the tests that run in CI with no network, listed in `docs/runbooks/stripe-data.md` (connector, cleaner, sync, database stores, app states).
- S6.6.2: the on-demand sandbox check in four steps in the same runbook (sync and compare with the inventory; run again for the catch-up; MRR; the Connections states). Last full run 27 Nov: all passed.
- S6.6.3: `docs/data/stripe-mrr-reconciliation.md`. Our MRR inputs for Sandbox Co, by L13 and ADR-0043, come to **$17,200, the same as Stripe's Billing overview** (S0.5.5). Without ADR-0043's "ended before the date" rule they would be $20,800 (the two cancelled-but-paid customers, the planted trap). The doc lists every reason the two may differ.

#### Left open

**Chunk F merged 27 Nov: [#412](https://github.com/ARNAV2684/StratiqAI/pull/412).** `main` green after chunk E (run 46039814356) and after chunk F (run 46041621369). **S6 closed 27 Nov.** S6 closes on chunk F's merge with green CI (Arnav, 27 Nov: "After merging and having a green signal of chunk E and chunk F, start and go for Sprint 7"). Left for later, each with who or what it waits for:
- **One-click connect** (S6.1.1–S6.1.2 round trip, S6.1.5 diagram and sandbox runbook steps exist): waits for the owner's Stripe platform account with Connect (S0.2.2). The code is in place behind `STRIPE_CONNECT_ENABLED`.
- **"Change a subscription, then Refresh now"** (demo step 3): needs a test account we can write to, under that platform account.
- **The onboarding connect step** (demo step 1): waits for S4 (#402, parked).
- **"Your books are read" email** (S6.2.4): not built.
- **The High "Action required" item for a failed sync** (S6.5.2): the status shows "May be out of date"; the item list arrives in S13 (`stripeCleaningItems` and the item codes exist).
- **The job runner driven live**: the steps ran live through `pnpm stripe:sandbox-sync`; the Inngest functions themselves have run only in CI's build and tests.
- **A login for Sandbox Co**, to see the signed-in Connections page with real data: needs Arnav's OK to create a test account.
- **A webhook's subscription** arrives with discounts unexpanded, so its percent off stays empty until the next load.
- **The two sign-in browser tests** marked to fix: issue #410 (lessons E27–E29). The password reset has no browser test until then.

