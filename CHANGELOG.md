# Changelog

One entry per sprint, newest first. Details are in [`docs/sprints/`](docs/sprints/README.md).

## Unreleased: the sprint-by-sprint walk (from 20 Nov 2026)

Arnav walks the plan in number order, S0 → S1 → S2 …: done sprints are briefed, the rest explained, and nothing is built until he says "go" ([how we work](docs/plan/08-how-we-work-sprint-by-sprint.md), [lessons learned](docs/plan/10-lessons-learned.md)).

- **Voice follows Nova, a clearer race to break-even, and plain backgrounds** (24 Dec, no database change, no paid call; Arnav: "Quick screen fixes 01, 06, 07"; items 01, 06 and 07 of Anshuman's app review): turning Nova off turns her voice off too. The race to break-even names the Best and Worst lines and puts a red dot where each case's cash runs out. Settings has a **Background graphics** switch: off is pure white or solid near-black, with no smoke or blur. The Board Report is plain white in both looks, and pages print dark on white from the dark look too.
- **Base follows the last 12 months, and "never runs out" is gone** (24 Dec, rules `2026.12.24-1`, no database change, no paid call; Arnav: "Forecast rule and words 02, 03, 13"; items 02, 03 and 13 of Anshuman's app review; [ADR-0111](docs/decisions/ADR-0111-base-last-12-changes.md), Proposed): Base grows at the average of the last 12 monthly changes, not the whole history, so the practice company's money now lasts 12 months, until October 2027. Every screen, email, alert and Nova answer says "if past growth continues"; a case that lasts the forecast says "24+ months", and a company already out of cash reads "Out of cash now" (it read "24+ months" on some pages). Where a growth cap was reached, the pages say the rate used and the rate before the cap.
- **Late QuickBooks changes show after the next sync** (24 Dec, no database change, no paid call; Arnav: "go, start the late QuickBooks fix"; item 10 of Anshuman's app review): the nightly sync and "Refresh now" read the current and the previous month again, because Intuit's change feed never reports payroll or credit card payments. One dated further back still waits for the monthly re-check.
- **A design for "Plan & card" in the practice onboarding** (24 Dec, no database change, no paid call; Arnav: "designing a pricing and card step in onboarding with fake numbers"): the last practice step shows three plans with made-up prices and a picture of the card boxes, which send nothing. The real onboarding is unchanged ([ADR-0116](docs/decisions/ADR-0116-plan-and-card-after-first-look.md)).
- **Two-step sign-in for every role** (24 Dec, one migration, no paid call; Arnav: "make mfa mandatory for members and viewers also"): once its switch is on, members and viewers set up a phone code like everyone else, right after choosing their password. The switch is a separate step ([ADR-0115](docs/decisions/ADR-0115-two-step-for-every-role.md)).
- **A wrong entry in the Decision Lab shows no result** (24 Dec, no database change, no paid call; Arnav: "go, start the late QuickBooks fix and decision lab entries"; item 09 of Anshuman's app review): the answer clears, the reason sits under the field ("Enter 1 to 50 people.") and saving is off until it's fixed. While a new entry is worked out, the words name the entry the answer is for. A saved version whose start month has passed still opens, and the list shows that month.
- **One check before the server's own key** (security sprint SEC4.B, 24 Dec, no database change, no paid call; Arnav: "start it"): one shared function asks "is this person in this company, and is their role high enough?" and only then hands over the key that skips the database's own rules. Reading connections and "Refresh now" use the person's own session instead. `pnpm lint` keeps the list of files that may use the key and fails on any other ([server-key.md](docs/security/server-key.md)).
- **Client health in the admin console** (24 Dec, no database change, no paid call; Arnav: "add everything under this"): the first page lists who needs help; each client's page shows whether QuickBooks and Stripe are working, with Refresh now, and staff can edit, pause, close and reopen a client. Pausing and closing now do something: automatic reads stop, and nobody at a closed company can open it. The dead Emails link is gone ([client-health.md](docs/runbooks/client-health.md)).
- **"Add client" in the admin console** (24 Dec, no database change, no paid call; Arnav: "Build the button"): on the Leads page, admin and sales staff type a company, a person and their email, and the invite goes out in one step. The person sets a password and lands on onboarding as the owner ([invite-flow.md](docs/architecture/invite-flow.md)).
- **Emails look like the app** (24 Dec, no database change, no paid call; Arnav: "redesign them according to our theme and pages"): the invite, the password reset and every other email now copy the sign-in page: Nova's orb, one rounded card, the royal blue pill button. A test ties their colours to the app's. Beta sends from `hello@stratiqai.ai` ([emails.md](docs/runbooks/emails.md)).
- **The sample company's runway alert agrees with its forecast** (23 Dec, no database change, no paid call; Arnav: "lead it with good new then warn about worst case properly", "Go, build it"): the alert still said cash runs out in November 2027, which the 5 Dec forecast rules ([ADR-0101](docs/decisions/ADR-0101-projection-spec-2-dec.md)) had made untrue. It now says the money never runs out on the base case but does in May 2027 on the worst case, under "Take a look when you can". Alerts, Command Center and Nova's "What needs my attention?" read the same item, and a test fails when its dates and the saved forecast disagree.
- **No more false "balances don't add up" alerts after a new year** (23 Dec, rules `2026.12.23-1`, no database change, no paid call; Arnav: "Go, build A to D"): QuickBooks starts income and expense accounts again from zero each financial year, and the account roll-forward check now knows it ([rules.md](docs/engine/rules.md), section 13). The false alerts close by themselves on a company's next engine run.
- **Onboarding on real connections** (23 Dec, one migration, no paid call; Arnav: "complete all parts of onboarding process here"; [onboarding.md](docs/runbooks/onboarding.md)):
  - **Seven steps:** password, welcome, company details, QuickBooks, Stripe (or "I don't use Stripe"), reading your books, first look. Leaving and coming back lands on the same step;
  - **Reading your books** follows the real syncs, with counts, "Try again" and a way on without Stripe;
  - **"Your books are ready" email:** sent once to the owner when the first read finishes after they closed the page; it reaches clients once the sending domain is set up ([emails.md](docs/runbooks/emails.md));
  - **First look:** cash, burn, MRR and runway from their own books, with Nova's track record;
  - **Admin console:** staff see which step each client is on and whether it needs help.
- **Nova reads your action items** (23 Dec, no database change, no paid call; Arnav: "Go, build A to D"): "What needs my attention?" now gives the list the Alerts page shows, High first, with what to do about each, instead of "not available yet". Read only: Nova can't close or change an item ([tools.md](docs/ai/tools.md)).
- **The Visual Lab's charts move onto their pages** (10 Dec, no database change, no paid call; Arnav: "Visual Labs: remove section, move charts"): customer layers on Revenue, the burn multiple and the race to break-even on Health Check, the burn clock on Spending, the runway map on the Decision Lab (a square fills the editor). A thousand futures is set aside for now. The Visual Lab leaves the menu; `/visuals` opens Command Center ([direction.md](docs/design/direction.md)).
- **Faster first reads for bigger companies** (23 Dec, no database change, no paid call; Arnav: "Go, build A to D"): records are saved up to 100 at a time instead of one by one, and a long first read of QuickBooks or Stripe is split into job steps of about 2 minutes that go on where the last one stopped, under the host's 300-second limit ([quickbooks.md](docs/runbooks/quickbooks.md)).
- **The sample company shows Nova's real track record** (23 Dec, no database change, no paid call; Arnav: "Go, build it"): the tour's Memory page and the website listed made-up run-out calls ("7 of 9 within a month"). Both now show the cash calls the engine saved, 16 of 16 within 10%, each beside what the bank then held, and the hand-written list is gone ([track-record.md](docs/engine/track-record.md)).
- **The redesign: a new look for every page** (8–9 Dec, no database change, no paid call; Arnav: "My goal is to only change the look of the app"; [direction.md](docs/design/direction.md)):
  - **Two looks:** Glass (light) and Nova (dark), with a new menu, header and search, on every page from sign-in to Settings;
  - **Live on real companies:** Alerts and the Board Report, which had said "Soon";
  - **New page:** the Visual Lab, six charts drawn from the saved run, with when to start raising and the customers needed to break even (`packages/engine/src/visual-lab.ts`);
  - **Checked:** every number compared between the old and the new dashboard on the same saved run (`scripts/redesign/`).
- **MRR compared with any month, "Save to memory", and the top bar** (8 Dec, no database change, no paid call; Arnav's four points of 8 Dec):
  - **Revenue:** "MRR compared" takes the place of "MRR against last month · Not ready yet": the last whole month beside last month, or any saved month picked from the list, with the change in dollars and percent (the engine's `mrrChange`, on two saved months);
  - **Nova:** "Save to memory" on the question box, each question, each answer and Nova's briefing captions, and "Add a memory" on the Memory page. It opens a box with the words in it, to change before saving (`POST /api/memory`, [memory-model.md](docs/ai/memory-model.md)); on the practice tour nothing is saved;
  - **Top bar:** the search bar no longer runs under the month dropdown: the date range has its own row under the bar at every width, and the switches' words show only on wide screens.
- **Arnav's review list of 6 Dec: 15 fixes from the 19 points** (6 Dec, rules `2026.12.06-1`, no database change, no paid call; Arnav: "For anything you want to ask a question about, take the recommended option and go ahead with it"):
  - **Nova:** an on/off switch in the top bar beside Nova's voice (off: no orb, no page briefings, no voice; the chat still answers), remembered in the browser.
  - **Command Center:** "Nova's read of this month" now shows for every company (a real company's read is looked up from its saved rows; it said "Not ready yet"); "Show the math" says "reaches zero or below" and "starts from the last complete month"; the trust line says what it counts ("Built from N QuickBooks ledger lines and N Stripe records"), and Connections says "N ledger lines read from QuickBooks" and "N changes from Stripe since the sync before"; the greeting is the first name, or "Hello there", never part of the email address.
  - **Spending and Health Check:** a Key insight's link on its own page jumps to the part of the page that answers it ("Open Spending" on Spending did nothing); "hosting" and "cloudstack" count as cloud vendors (rules `2026.12.06-1`, engine and answer key, so Cloudstack Hosting shows); Health Check's MRR shows last month and the change; the revenue vs spending card follows Anshuman's rule ([health-badge.md](docs/engine/health-badge.md): green "Healthy", amber "Not fast enough yet" / "Spending outpaces revenue", red "Act now…", by Base-case runway, from the engine's `healthBadge`), on Command Center, Cash Forecast, Spending and now Health Check.
  - **Decision Lab:** opens on Base with the engine's standard caps (20%, 10% after month 12); a saved what-if opens only from "Open in the editor".
  - **Memory:** who paused memory is "you", a name, or "A teammate"; never an email address (the saved versions' "by" too).
  - **General:** "Send feedback" in the top bar emails the team inbox with the page path (`POST /api/feedback`, 10 an hour per person); "Coming soon" on Alerts, the Board Report (menu and page) and Health Check's "What Nova checked"; "Last synced" names the company's time zone ("11:14 pm PST"), since a sync late on 4 Dec in California is 5 Dec in India.
- **Key insights on Command Center, and each page's own** (5 Dec, polish item 11, no database change, no paid call, no new number; Arnav's "do 9,11 first", "On Command Center (Recommended)", "Fixed sentences (Recommended)" and "only as of now implement 11"; this PR):
  - a Key insights section under the runway chart shows the three that matter most right now. Each card has a status (Act now, Watch closely, Healthy, Steady), its one figure, what happened, "Why this matters", the next step with a link, and "Ask Nova" (the question written into the chat, not sent);
  - Cash Forecast, Revenue and Spending show their own insights in the same shape ("What this means");
  - the insights are runway at today's burn (with both cases behind it), MRR's change and who cancelled, revenue growth against spending growth, the spending change and its biggest mover, a customer over 25% of MRR, and books to tidy. The words are fixed sentences filled with saved figures (`apps/app/src/lib/insights/key-insights.ts`); fixed rules pick and order them, so the same run gives the same list. On the practice company: MRR (Act now), runway 9.79 months (Watch closely), revenue +18.40% a month against spending +4.14% (Healthy).
- **Equipment is investing money, not operating burn** (5 Dec, rules `2026.12.05-2`, [ADR-0102](docs/decisions/ADR-0102-investing-class.md) Proposed; Arnav's "Go: Chunk A, then B"; one migration, in the cloud since 5 Dec as `20261205034529`; #500):
  - QuickBooks `Fixed Asset` accounts (equipment, furniture, vehicles, buildings) get a new cash-flow class, `investing`. Their money stays in Cash Burn and Cash Revenue and leaves Operating Net Burn; `Other Asset` accounts (deposits) stay operating. Two new monthly rows, `investing_outflows` and `investing_inflows`;
  - the cleaner, the engine and the independent answer key follow, agreeing row for row. Cash Burn, Cash Revenue, Net Cash Burn, runway and the forecast don't change. On the practice company only its three laptop months move: Operating Net Burn drops by $7,600 (Mar 2025), $9,800 (Sep 2025) and $6,400 (Mar 2026);
  - Cash Forecast's Cash Burn "Explain" gains a line, "Equipment and other investments", and Operating Net Burn's line (screen, word list, Nova) now reads "…with all financing and equipment purchases left out";
  - the migration widens `qb_accounts.cash_flow_class` to allow `investing` and moves saved `Fixed Asset` accounts to it (pgTAP `0026`).
- **The projection spec of 2 Dec: forecast from 6 complete months, Base on the full history, start from the last month** (5 Dec, rules `2026.12.05-1`, [ADR-0101](docs/decisions/ADR-0101-projection-spec-2-dec.md) Proposed; one migration, in the cloud since 5 Dec as `20261205034523`; no paid call; Arnav's "Go: Chunk A, then B" and "Follow the spec: all months"; this PR):
  - no forecast under 6 complete months ("Not enough history yet"; runway at today's burn still shows); Base's growth is the average over the whole history; the forecast starts from the last complete month; a growth rate over the cap is flagged; a case whose cash never runs out and whose money in passes money out is "cash-flow positive" with its month; with no burn, runway at today's burn reads "Cash-flow positive" with the cash in the bank;
  - the engine, the independent answer key (2,443 rows, agreeing to the cent), the back-test and the practice run follow. On the practice company Base turns cash-flow positive in October 2027 and never runs out (it ran out in November 2027); Best in April 2027; Worst still runs out in May 2027;
  - the migration lets a saved what-if line hold the new status; the Command Center, Cash Forecast (with the spec's five limits), Decision Lab, Home, the morning email, the checks, Nova and the website's practice figures say "never runs out, cash-flow positive by …" where a case never runs out.
- **Nova's voice: Shift+M and an on/off switch** (5 Dec, no database change, no paid call; Arnav's "The command to mute Nova will be Shift+M", "Make it a switch" and "Yes, push and open the pull request"; this PR):
  - Shift+M mutes Nova anywhere in the app and on the intro screens, stopping her mid-line, and turns her back on at the next press. It is skipped while typing in a box and with Ctrl, Cmd or Alt held; in the app a toast says what changed and how to undo it;
  - the top bar's speaker icon is now a "Nova's voice" switch (the "Compare to previous period" style); on a phone the words drop and the icon and switch stay. The choice is still remembered in the browser.
- **Nova's answers as pictures, and Nova as a senior CFO** (5 Dec, no database change, no paid call; Arnav: "it should be in columns or in visualizations", "Write in its behavior that it is a very senior professional CFO"; this PR):
  - each answer carries `visuals` built from what it read: a month-by-month bar chart, bars for what moved a figure or what makes it up, Base, Best and Worst side by side, the two runways, a hire against Base. Every figure a saved fact; a picture's figures count as said, like a tile's;
  - the practice writer's text is short: it names the top two movers and points to the picture instead of a sentence per month, record or customer; the currency note and the "numbers cover up to" line leave the text (the card shows them);
  - the card folds notes past the first two behind "More notes on these numbers", the currency note last;
  - Claude's prompt `system.v5`: a very senior, professional CFO in a one-to-one (what it means, why, what to do), and a strict shape: one paragraph of at most four sentences and about 70 words, at most three numbers, no Markdown, nothing listed that a picture shows, no currency note. The card drops any bold marks or bullet dashes a model still writes. The question bank: 70 of 70;
  - six test questions on real Claude ($0.24, Arnav's yes): every answer had its picture and a CFO's reading, but ran to three or four paragraphs with lists, so the shape above was made strict after that run.
- **Three fixes from Arnav's screenshots: the runway headline, records as a table, ElevenLabs only** (5 Dec, no database change, no paid call in the code; Arnav's "First, fix that", "More than 24 months (Recommended)", "Table with bars (Recommended)", "Yes, copy it and turn it on"; this PR):
  - when the money lasts the whole 24-month forecast, the Command Center, Nova's briefing, the intro, the Board Report and the chat's runway card say "lasts more than 24 months" instead of "lasts until —";
  - Nova's answer carries the records it read as `records`, and the chat card draws them as a table with bars (who, type and date, amount; biggest first; $0 rows left out). The stand-in's text points to the table instead of stringing every record into one sentence;
  - Nova speaks only in the ElevenLabs voice: the browser's voice is gone everywhere. With no clip (no key, the tour's cap, an error) the line shows silently for its reading time; a line the browser holds back until the page's first click plays at that click.
- **Nova: a follow-up's card shows only its own figures** (5 Dec, no database change, no paid call; Arnav's "Dates don't pick tiles (Recommended)" and "Yes, go"; this PR). A follow-up showed a tile from an earlier answer: the number checker credited "as of December 4, 2026" to the first saved figure with that date, and the chat's earlier figures come first. A date now cites a figure only when it is the figure (the cash-out month); a date that only says when a figure applies is approved but cites nothing. Tiles, the records drawer, the next step and "how sure" follow the figures the answer says; a figure a follow-up repeats still gets its tile. The question bank's expected answers are unchanged.
- **Named facts: money in by QuickBooks customer, cash by bank account, and Nova's name look-up** (5 Dec, no database change, no paid call, nothing deployed; Arnav's go "Yes, go" and "Yes, save a 12-month total (Recommended)"; this PR). On Sandbox Co, Nova said it couldn't find a customer and bank account the founder named, though their money was synced and counted:
  - the engine saves who paid each month's Cash Revenue, by QuickBooks customer ("no customer" for the rest), each customer's total over the last twelve complete months, and each bank account's month-end balance and balance today (rules.md section 21). Each list adds up exactly to the total the run already saves; the independent answer key works the same figures out from the raw files (73 new rows, agreeing to the cent);
  - Nova's new `find_name` tool looks a name up in the saved numbers (customers, bank accounts, vendors, spending accounts, Stripe customers and plans) and quotes each saved figure; `get_drivers` splits Cash Revenue by customer and cash by bank account; the number checker hears "money in" as revenue talk. "Give me details of Bayview" answers with $431,600 over the year, $50,400 in November and $358,680 in Bayview Operating (a test company shaped like Sandbox Co's gap, made-up names). Sandbox Co itself needs one new engine run to show it.
- **S12 · S12.3.2, the gte-small step's fix** (5 Dec, no database change, no paid call; Arnav's "go" 5 Dec; this PR):
  - recall asks the database which kept memories have no fingerprint yet (`storedFingerprints().missing`), instead of reading it off a memory whose read never fetched the column. Before, every memory looked done, so nothing was ever fingerprinted or kept (found by the first Sandbox Co question: 194 ms, 0 kept);
  - a memory no longer says whether it has a fingerprint; a test fails if a memory read uses a column it didn't select;
  - with the switch off nothing changes and nothing extra is read. ADR-0025 notes Supabase's "being considered for deprecation" notice for the built-in gte-small, with the stand-in as the fallback.
- **S12 · S12.3.2, the gte-small step** (5 Dec, no database change, no paid call, nothing deployed; Arnav's 4 Dec rule, each choice on the S12 page; [#489](https://github.com/ARNAV2684/StratiqAI/pull/489)):
  - the `fingerprint` Edge Function (`supabase/functions/fingerprint`): gte-small meaning fingerprints with the runtime's built-in model, called only by our servers with the project's secret key, failing closed, never logging;
  - recall uses real fingerprints when `NOVA_FINGERPRINTER=gte-small`: each kept memory is fingerprinted the first time a question needs it and stored, the stored ones scored by the existing `match_memories`; a failure falls back to the free stand-in for the whole question;
  - off by default: with the switch unset recall is byte-for-byte as before and stores nothing. Deploying the function, a smoke call and switching it on wait for Arnav's own yes (`docs/runbooks/supabase.md`).
- **S12 · S12.8.2, S12.5.1, S12.5.2, S12.8.3, smarter over time (chunk E)** (4 Dec, no database change, no paid call; Arnav's 4 Dec rule, "go with the recommended option", each choice on the S12 page; [#484](https://github.com/ARNAV2684/StratiqAI/pull/484)):
  - each saved what-if's call is set against what happened: the cash its what-if line called for each month since, against the bank's month-end cash, within 10% (the track record's own rule, now one engine function). Worked out from saved runs on read, nothing stored;
  - Nova's answers about past decisions say how they turned out ("Nova said $747,467.73 at the end of October 2026; the bank held $793,402.59, close to Nova's call"), every figure a saved one and the number checker unchanged;
  - the Memory page shows Nova's track record: the month-by-month cash calls three months on, with the run's own count of how many were within 10%, then each saved what-if against what happened, or "too early to tell"; a decision memory's "What happened" is filled in;
  - the "month 1 vs month 6" eval: the same 8 questions with and without memory, all 8 more specific in month 6 and every answer passing the number checker first time (`docs/ai/memory-model.md`). The onboarding first look waits for parked S4.
- **S12 · S12.4.1–S12.4.3, S12.2.2, S12.8.1, S12.8.4, S12.7.3, the memory screens (chunk D, second part)** (4 Dec, no database change, no paid call; Arnav's go "Yes, start chunk D", his choices on the S12 page, the rest under his 4 Dec rule; this PR):
  - the Memory page leads with why Nova remembers, links to the track record and the final privacy note (`/memory/privacy`), then "Waiting for your OK", then "What I remember" (newest first, a filter button per kind), then the decisions history;
  - each memory card says where it came from ("You told me", "Nova found", "You confirmed") with the sentence it came from; Edit right in the card; Forget asks once and is for good; viewers see but don't change;
  - an answer that used memories shows small chips that open a pop-over; after an answer, "Want me to remember that?" offers Keep / Edit / No;
  - "Pause memory" for the whole company, with who paused it and the day: while paused Nova uses no memory in answers, catches none, and "remember that…" gets a fixed sentence; nothing is deleted.
- **S12 · S12.4.2, pause memory: the switch and the database's refusal (chunk D, first part)** (4 Dec, one database change and the store, nothing on screen yet; Arnav's go "Yes, start chunk D", then "Both (Recommended)" and "The whole company (Recommended)"; [#480](https://github.com/ARNAV2684/StratiqAI/pull/480)):
  - `memory_settings`: one switch per company. Only the server writes it, naming a person who can edit memories (a write with no named person, a viewer or another company's person is refused); who and when are the database's own; each change is in the audit log;
  - while paused, the database refuses every new memory (said in chat, suggested by Nova, from a decision or a chat summary) with the hint `memory_paused`, which the store turns into a fixed "Memory is paused" code; existing memories can still be edited or forgotten;
  - `memoryPause` in `@stratiq/db/memories`; pgTAP `0024_memory_settings`. The page's switch, and Nova using no memory while paused, come with the screens.
- **S12 · S12.3.3–S12.3.5, S12.7.1, S12.7.2, finding and using memories (chunk C)** (4 Dec, backend only, no database change, no paid call, nothing new on screen; Arnav's go "start chunk c in new sesion"; this PR):
  - before Nova answers a member of a real company, it reads the company's newest 500 kept memories (as the person, the company named in the query), keeps only current ones (never suggestions, forgotten, replaced or ended ones), lets the newer statement win per kind and topic, always adds the founder's preferences, and takes the 5 that fit the question best (a kind the question names is a filter; then meaning on the free stand-in and shared words, topic and year);
  - they go to Nova as labelled background notes; any figure from one passes the (unchanged) number checker only in a "you told me" sentence; the answer keeps memory ids and freshness only, never their words;
  - a plan whose date has passed is marked outdated and, once per chat, Nova asks "Is it no longer true?" with chunk B's buttons (Arnav: "Say it's outdated, ask", "Once per chat"); background not confirmed for a year is marked "may be out of date";
  - the free stand-in adds one "You told me: …" line (Arnav: "Yes, one "You told me" line"); without memories every answer is exactly as before; a failed recall never fails the answer. The gte-small helper stays off ("Own small step after C").
- **S12 · S12.2.1, suggestions after a chat (chunk B, second part)** (4 Dec, backend only, no database change, no paid call, nothing on screen; under Arnav's chunk B go; this PR):
  - after each answered question in a real company's chat, a background job (`memory-capture`) reads the question and suggests up to three of the founder's own lasting sentences ("we plan to…", "I prefer…") as memories, each with the sentence it came from. Nothing is used until someone keeps it;
  - a sentence already kept or already suggested (60% of its words shared) isn't suggested again, and each question is read once, so a turned-down suggestion doesn't return;
  - each suggestion is written for the chat's owner, read from the database (`x-sq-actor`); viewers get none. The event and logs carry ids only;
  - the free stand-in only, no model. The practice company and memory commands send nothing; a failed send never fails the answer.
- **S13 · S13.3.1 (without the brief), S13.3.4, the daily morning email (chunk E)** (4 Dec, backend only, no database change, nothing on screen; Arnav's go "Yes, start it now", then "7:00 am (Recommended)", "Owners and admins (Recommended)" and, for cash already below zero, "\"Your cash is below zero today.\" (Recommended)"; this PR):
  - every hour, `morning-email-hourly` starts the email of each company where it is 7 a.m. on its own clock, one start per company and local day (Inngest drops a second);
  - `morning-email` runs the two connection rules first, so "no sync for 36 hours" is caught even when no sync ran, then sends the open High and Medium items marked for the email and never emailed, High first, with the saved run's available cash and runway. Each item sent is stamped `emailed_at`, so none goes twice; with nothing new, no email;
  - it goes to the company's owners and admins until the notification settings (S13.3.3), and only to the test inboxes on `MORNING_EMAIL_TEST_RECIPIENTS` until the real sending domain exists: anyone else is held and counted, and the items stay unsent;
  - the runway line has a fourth case, "Your cash is below zero today.";
  - the checks job and the morning email share one env-scoped Inngest concurrency key, `"action-list"` (limit 1), so two passes never compare against the list at once;
  - tested over three pretend mornings: two items on day 1, only the new one on day 2, no email on day 3.
- **S12 · S12.2.3, S12.2.4, S12.2.5, catching memories (chunk B, first part)** (3 Dec, backend and Nova's chat replies; no database change, no paid call; Arnav: "Yes, start chunk B", then "Show it, ask once (Recommended)", "Say what it saved (Recommended)"; this PR):
  - a saved Decision Lab what-if becomes a memory on its own: the founder's reason as written, what changed as its topic, no figure stored as a fact. A memory that fails never fails the save;
  - in Nova's chat, "remember that…" saves a memory as the person and says what it saved. "Forget that…" and "… is no longer true" show the closest memory and ask once; only a yes in the same chat acts. No model is called, so they cost nothing. Viewers are refused by the database;
  - the newer statement wins: a new memory close to a kept one of the same kind (sharing 60% of its words, on the free stand-in) asks once whether it replaces it;
  - the number checker isn't widened: a command's reply quotes the founder's words exactly, and an ordinary answer still can't take a number from a memory. The practice tour and the practice company remember nothing;
  - [`docs/ai/memory-model.md`](docs/ai/memory-model.md) gains "How memories arrive". Suggestions after a chat (S12.2.1) come in their own change.
- **S13 · S13.2.1, S13.2.2, S13.1.4, the Action required list and when checks run (chunk D)** (3 Dec, backend and one database change, nothing on screen; Arnav: "Yes, start chunk D", then "Close it, then a new one (Recommended)"; this PR):
  - a new `action_items` table (migration `20261203141440_action_items`, in the cloud on Arnav's "Yes, apply it"): one row per problem a check found, with its rule and version, priority, message, how to fix it, what "View records" opens, whether it goes in the email, when it was first and last seen, and its status. Only the server's key writes; members read their own company's items; staff only with break-glass;
  - one problem, one item: a second open or dismissed item for the same problem is refused, in the job and in the database. An item closes itself when the problem goes away, a dismissed one too (keeping its reason); a returning problem is a new item;
  - the checks job (`action-required-checks`) follows every engine run (every rule, on that run) and every sync (the two connection rules, since a failed sync starts no run). A failed run raises "Today's numbers didn't update" and leaves the rest of the list alone. The names and dates in messages come from the books, every figure from the saved run;
  - on the practice company's real run, the five items of demo 1 open, and a second identical run opens none.
- **S10 · S10.6.1, two accessibility fixes on the Decision Lab** (3 Dec, after S10's close, screens only; found by the tour's accessibility spec while fixing the Settings link; Arnav, in the Wave 4 coordinator session: "Yes, start the fix", then, on seeing it in both looks, "Note clearer, rest greyed (Recommended)"; this PR):
  - the lists of why a what-if couldn't be tried or saved are real lists again: the alert is a box around the list, always on the page, so a screen reader still reads the list out when it appears (it was a list marked as an alert, so its items failed the check);
  - when saving is off (the practice tour, the real-run preview, people who can't save), the reason box and the Save button are greyed as before, and the note beside them saying why is no longer greyed: in the dark look it was too faint to pass the contrast check;
  - a new test keeps both true ([`lab-a11y.test.tsx`](<apps/app/src/app/(app)/lab/lab-a11y.test.tsx>)). The tour's two read-only accessibility specs: 79 passed, 3 failed on `main` (the three Lab cases); 82 passed, none failed with the fix.

- **S12 · S12.1.1–S12.1.3, S12.3.2, the memory store (chunk A)** (3 Dec, backend and one database change, nothing on screen; Arnav: "Yes, start chunk A", then "Everyone who sees the numbers (Recommended)", "Everyone except viewers (Recommended)", "Only the person who chatted (Recommended)", "Only with break-glass (Recommended)", and for the cloud "Yes, apply it"; this PR):
  - a new `memories` table (migration `20261203134721_memories`): one row per memory of one company, in [ADR-0095](docs/decisions/ADR-0095-memory-kinds.md)'s six kinds, with its words, the dates and amounts the founder stated, its source and exact sentence, its author, its status (suggested, kept, edited, forgotten), valid from and to, what replaced it, and a meaning fingerprint (gte-small, [ADR-0025](docs/decisions/ADR-0025-embeddings.md));
  - the database keeps the rules: forgetting empties the words, figures, quote and fingerprint and is final; suggestions are never used and only their person keeps or turns them down; one memory per decision; chat summaries carry no amounts; new words empty the fingerprint; the audit log records every step, never the words;
  - the locks: everyone who sees the numbers reads; everyone except viewers keeps, edits and forgets; a suggestion is seen only by the person who chatted; staff only with break-glass;
  - `match_memories`, the meaning search over kept, current memories (the recall step itself is chunk C); `@stratiq/db/memories` (reads and writes) and `@stratiq/ai`'s `memory` folder (the fingerprinter and a free stand-in for tests); [`docs/ai/memory-model.md`](docs/ai/memory-model.md);
  - tests: pgTAP `0022_memories` (49 checks) and one memory per company in `0011`. On the cloud, the advisors show nothing new and the generated types match.
- **S13 · S13.1.1–S13.1.3, S13.5.2, S13.5.3, the checks (chunk C)** (3 Dec, backend and the engine's two new saved rows, no database change; Arnav: "Yes, start chunk C", then "The biggest one (Recommended)", "Only 10% or more (Recommended)"; this PR):
  - every rule of the [check catalogue](docs/engine/checks.md) but "runway moved" (Wave 5), in `packages/jobs/src/checks`: fixed rules, no AI, over a saved run and the connections' sync status. High: a connection broken, data out of date, a data check gap, a failed run, out of cash now. Medium: a possible duplicate, a possible double refund, the revenue gap, growth capped, a bank account to confirm, records not in US dollars, a few customers. Low: uncategorised, the setup entry, test-mode records. And at most one good-news item: the biggest move, plans and costs only at 10% or more;
  - each finding carries its rule and version, priority, "same problem" key, plain-English message, how to fix it, what "View records" opens, and whether it goes in the morning email. Checks never change a number (demo 5, tested). Keeping them as Action required items and running them after every sync is chunk D;
  - on the coordinator's file call, the engine saves two more rows: `top3_concentration` and `test_mode_records` (rules.md §6 and 1.9). No existing number changes, so the rules version stays `2026.11.29-1`. The independent answer key works both out too (26 rows added, none changed);
  - on the practice company: a few customers (Juniper Bio, Forge Mobility and Granite Fintech, 51.1%), records not in US dollars, the Brightline Media look-alikes, the setup entry, and the good news (Cedar & Pine Legal down $3,500.00 in October 2026).
- **S9 · S9.5.1, the tour's Settings link** (3 Dec, screens only; found by the phone fix; Arnav, in the Wave 4 coordinator session: "Yes, start the fix", then, on seeing it running, "Keep it as shown (Recommended)"; this PR):
  - in the practice tour and the real-run preview, the side menu's Settings (and search's "Settings") opened "page not found"; it now opens the Settings page signed-in founders see, with one line: "This is a made-up company, so there is nothing to change here. Sign in to manage your own team." Team leads to sign-in;
  - the signed-in Settings page is unchanged on screen; it now sits in a plain box, since the shell already holds the page's one `<main>`;
  - a new test checks every side-menu link has its page in the signed-in app, the tour and the preview ([`menu-links.test.tsx`](apps/app/src/components/nova/menu-links.test.tsx)); the tour's browser spec gains Settings.
- **S9 · S9.5.3, sliding tables reachable by keyboard** (3 Dec, screens only; found running the tour's accessibility spec for the Settings fix: the Decision Lab's cases box from the phone fix failed it; Arnav: "Yes, fix it in the same one (Recommended)"; this PR):
  - every box a table slides in (the Lab's cases, Revenue's "How MRR moved" and Customers, Cash Forecast's month by month, Spending's statement, Memory's track record, Connections, the full rows table) can be reached and scrolled by keyboard, and is named after its table (never a figure);
  - the phone-tables test gains that fourth rule, on every room and across the source ([`tables-fit-a-phone.test.tsx`](<apps/app/src/app/(app)/tables-fit-a-phone.test.tsx>)).

- **S12 · S12.3.1, which free helper finds memories (piece 3), and the privacy-note draft (piece 4)** (3 Dec, docs only; Arnav: "Keep free stand-in (Recommended)", "Yes, start piece 3", "Yes, download them", "gte-small (Recommended)", "Inside the database's functions (Recommended)", "Yes, write the draft", "Keep it as the draft (Recommended)"; this PR):
  - [ADR-0025](docs/decisions/ADR-0025-embeddings.md) is decided: **gte-small**, run inside Supabase's own functions. On a made-up notebook (60 memories, 41 questions), it put the right memories in the top 5 89% of the time, against 46% for plain word matching, 83% for all-MiniLM-L6-v2 and 81% for bge-small. The test ran outside the repo, on Arnav's laptop; nothing was sent to an outside company;
  - S12's page gains the Wave 4 resume, Arnav's words, and the first draft of the memory privacy note (S12.7.3). The note says plainly that founder text still reaches Anthropic when memories are used in an answer and when a chat is read for memories.

- **S13 · S13.3.2, S13.5.4, the morning email's design (chunk B)** (3 Dec, the email template on made-up numbers; nothing sends it yet; Arnav: "Yes, start chunk B", then "Cash in the bank (Recommended)", "The StratiqAI team (Recommended)", "Looks right"; this PR):
  - a new `morning` template in `packages/email`: the date and greeting, one headline number (Available Cash) with the runway date under it, "One thing to watch" (the first new item), "Also new today", each item with a High or Medium tag and its own button into the app, at most one good-news line, and a link to the email settings;
  - it places only the words and figures it is given (rule 6); the daily job (chunk E) will fill it from the saved run and the open items. "Lasts past the forecast" and "no runway date yet" are told apart, and a morning with nothing new says so plainly;
  - it shows at `/design/emails` with a made-up company. Catalogue: [`docs/runbooks/emails.md`](docs/runbooks/emails.md).

- **Wave 4 coordinator's housekeeping** (3 Dec, docs only; Arnav: "Yes, do it now"; this PR):
  - [lessons learned](docs/plan/10-lessons-learned.md) gains E67–E84 from Wave 3 (the merge queue, paid voice calls, advisor rules, CI outages, out-of-memory installs, database tests that check the address, live syncs and `data_coverage`, multi-row inserts);
  - the plan copy catches up with the S7–S13 pages (S10 and S11 closed, S9's phone fix and E83 note, S12 and S13's paused state);
  - [the parallel-work guide](docs/plan/parallel-work-guide.md) opens the Wave 4 board (S12 and S13): nothing started yet; Arnav chose the two backends side by side and S4 after Wave 5.

- **S7 · S7.2.3, live syncs write the data coverage note** (3 Dec, backend only, no database change; found on the 3 Dec demo walk, lesson E82; Arnav: "First day with an entry (Recommended)", "Day before the older sync (Recommended)", "Yes, build it now"; this PR):
  - after every successful QuickBooks and Stripe sync, before the engine is asked to run, the `data_coverage` note is worked out from the rows stored for that company: the books start on the first day with a ledger entry, and are up to date as of the day before the older of the connected sources' last good syncs, in the company's timezone;
  - before this, only the fixture scripts wrote it, so the engine skipped every live company (Sandbox Co stayed on "Still reading your books");
  - a failed or unfinished sync never moves the date on; with nothing to say yet the note is left alone. Docs: [`docs/data/dictionary.md`](docs/data/dictionary.md#data_coverage-what-period-the-data-covers).

- **S9 · S9.5.2, tables fit a phone (the phone fix)** (3 Dec, screens only: wrapper classes, no logic or wording; found walking S9's demo, point 5; Arnav: "Yes, fix it in a new session", then his standing instruction for the night, "select the recommended options, do the flow, and give me the output"; this PR):
  - at 375px, Revenue's "How MRR moved" slides inside its own box instead of pushing the whole page sideways (462px). The number buttons' hidden screen-reader labels had escaped the box, because the box wasn't positioned; it now is;
  - the Decision Lab's cases table (Base, Best, Worst) was cut off at 375px; it now slides inside its own box, and its grid cell may shrink;
  - Spending's statement table and Memory's track record get the same positioned box (they fit, but had the same weak spot);
  - a new test renders every room of the practice tour and checks every table against those rules ([`tables-fit-a-phone.test.tsx`](<apps/app/src/app/(app)/tables-fit-a-phone.test.tsx>)).

- **S11 · S11.8.7, "Can I afford two engineers?" (piece L)** (2 Dec, backend and route lines, no database change; Arnav: "Yes, start piece L now", "Nova tries it, nothing saved", "Ask once, founder types it", "Next month, said in the answer"; this PR):
  - a new tool, `try_hire`, asks the engine to try the hire on the latest saved run with S10's trial (the Decision Lab's own), nothing saved; Nova says what was tried, then when cash would run out with the hire beside Base, labelled Custom (practice company: two engineers at $10,000 a month from December 2026 run out in August 2027, against November 2027);
  - with people but no cost, Nova asks the cost once and the founder types it; with no start month, next month is used and said;
  - the question bank is 70 of 70 on the free stand-in. Docs: [`docs/ai/tools.md`](docs/ai/tools.md), [`pipeline.md`](docs/ai/pipeline.md#the-clarifying-question-s1183), [`eval.md`](docs/ai/eval.md).

- **S11 · S11.1.1, Nova's scenario tools on real numbers (piece K)** (2 Dec, backend and two route lines, no database change; Arnav: "Yes, start piece K now", "Fix it in piece K (Recommended)", "Nothing saved yet (Recommended)"; #462):
  - "Compare our scenarios side by side" answers with Base, Best and Worst from the saved run (growth rates, runway, the cash-out month, or the lowest balance when cash doesn't run out), as in the answer key;
  - Nova reads the founder's saved what-if (the version in use and the two before it, with date, reason and choices, always labelled Custom) and the decisions history, newest first, through S10's reads passed in by the chat route; where nothing is saved (and on the practice tour) it says "You haven't saved a what-if yet." / "No decisions are recorded yet.";
  - a saved what-if can never change an answer about today or Base: the reader used to file a saved what-if's rows under "actual"; it now reads only Base, Best and Worst, and a test checks every number with and without one;
  - "What changed last month?" answers with Gross Burn and MRR and what moved each; the question bank is 68 of 68 on the free stand-in. Docs: [`docs/ai/tools.md`](docs/ai/tools.md), [`wiring.md`](docs/ai/wiring.md), [`eval.md`](docs/ai/eval.md).

- **S10 · chunk G, S10's road end to end** (2 Dec, one browser test, no app or database change; S10.5.2, rest of S10.6.6; Arnav: "Ready for CI, off for now (Recommended)", "Yes, start chunk G now"; this PR):
  - `e2e/s10-what-if-journey.spec.ts` walks try → save with a reason → Saved versions and Memory's "Your decisions" → a new saved run, once with a hire and once without, and checks that every figure but the what-if's own line, and the Command Center's headline, stay the same;
  - it makes its own test company (owner, the practice books, a first engine run) on CI's throwaway database and is skipped anywhere else; it stays off until browser tests return to CI, and Arnav's hand list covers the same road on Sandbox Co.

- **S10 · chunk F, save, versions and history** (2 Dec, screens and three server routes, no database change; S10.3.3, S10.4.1; Arnav: "Yes, start chunk F now", "3 to 500 characters (Recommended)", "Refuse it, say nothing changed (Recommended)", "On the Memory page, at the top (Recommended)", "The box, greyed, with a note (Recommended)", "On the what-if page, below Nova's read (Recommended)"; this PR):
  - the owner and admins save a what-if with a reason (3 to 500 characters) from the Decision Lab: "Saved as version N." with Nova's prediction that day; saving the same choices again is refused ("Nothing has changed since version N."); members and viewers see the box greyed ("Only the owner and admins can save a what-if."); the practice tour saves nothing;
  - **Saved versions** below Nova's read: who, when, why and Nova's prediction for each, "In use" on the newest, "Open in the editor", two ticked side by side, 20 at a time; the editor opens on the version in use;
  - **Your decisions** at the top of Memory: every saved what-if, dismissed alert and confirmed bank account, newest first, with filters and "Show more"; someone who left shows as "A former teammate";
  - the save door (`POST /api/what-if/save`) takes the person and company from the session only, never the body, and is server-only; `@stratiq/jobs` exports the save (coordinator's file call, two lines).

- **S10 · chunk E, the what-if page on real runs** (2 Dec, screens and one server route, no database change; S10.3.1, S10.3.2, S10.3.4, S10.6.1, S10.6.5; Arnav: "Yes, start chunk E now", "Keep these limits (Recommended)", "Hide it until Nova can answer (Recommended)", "Start from today's page, show you running (Recommended)", then "Looks good as is"; this PR):
  - the Decision Lab works on any company's saved run, not only the practice tour: hires of any size (1–50 people, $0–$100,000 a month each, any forecast month, up to 5 lines), revenue and expense growth (−50% to +50% a month, "Follows Base" until moved) and the two caps (0–50%, standard 20% and 10%);
  - every edit is a trial run on the server (`POST /api/what-if/trial`), nothing saved: "if I do this" beside "Right now" (money runs out, months of money, lowest cash), the Custom line on the chart, the full Custom row, and the runway waterfall one step at a time (growth, caps, hires), each bar from the engine;
  - Base, Best and Worst each get one line on how they are built, with their saved rates; "Custom shows on this chart only" sits under the chart key; "Ask Nova about this" is hidden until Nova can answer what-ifs; saving with a reason is chunk F.
  - the editor's limits are Arnav's decision in `packages/db/src/decisions/rules.ts`' comment and [`docs/engine/assumptions.md`](docs/engine/assumptions.md) (wording only).

- **S11 · S11.4.5 and S11.3.4, feedback on answers and the checker's blocked drafts** (2 Dec, screens, backend and one database turn; Arnav: "You go with all recommended options and build", each choice the recommended one; this PR):
  - every answer ends with thumbs up, thumbs down and "Copy answer"; a thumb opens an optional note (500 characters); the last thumb counts and comes back when the chat is reopened; the practice tour saves nothing ("Practice tour: feedback isn't saved.");
  - each draft the number checker blocks is saved against its chat (question, draft, the numbers that failed and why, attempt, model, prompt version); a failed save never stops the answer;
  - two new tables, `nova_answer_feedback` and `nova_checker_failures`, removed with their chat, with row-level security tested in pgTAP 0021: the asker reads their own thumbs; a client's words only under an open break-glass; admin and support staff see a summary without words on the admin console's new **Nova review** page. Docs: [`docs/ai/wiring.md`](docs/ai/wiring.md#6-feedback-and-blocked-drafts-s1145-s1134), [data dictionary](docs/data/dictionary.md#novas-feedback-and-blocked-drafts-s1145-s1134).
  - the staff summary is the server's key only (`nova_review_server_only`): after the first cloud apply the security advisors flagged the two summary functions as callable by any signed-in person; they now take the staff member's id from the checked session, and the blocked drafts' chat link gets its (conversation_id, company_id) index.

- **S11 · S11.4.2 and S11.4.3, the rows behind an answer and "Ask about this"** (2 Dec, screens and backend, no database change; Arnav: "Yes, start piece I now", "Turn that line into a chip (Recommended)", "Answer that number, say if it changed (Recommended)", "In the rows drawer (Recommended)", "Show it only where Nova answers that number (Recommended)"; #459):
  - an answer's "Checked against …" line is a chip: it opens the rows behind the headline figure, on top of the chat; Escape closes only the rows;
  - "Ask about this" sends the number it was pressed on with the question; Nova is told to answer that number first, and if the page showed an older run, the answer says "Your numbers were refreshed after this page opened, so this answer uses the newer ones.";
  - the rows drawer gains "Ask Nova about this" for the numbers Nova answers directly (cash, runway, the four burns, MRR, ARR, net income, the lowest projected balance); the cash card now asks "What's behind our cash in the bank today?". Docs: [`docs/ai/wiring.md`](docs/ai/wiring.md#ask-about-this-s1143-2-dec-2026).

- **S11 · S11.8.5 and S11.4.4, the answer card and the empty chat** (2 Dec, screens, one line in Nova's library, no database change; Arnav: "Yes, start piece H now", each part chosen by multiple choice after it was shown running; #458):
  - the card as he directed: the steps fold into "How Nova got this · N steps"; tiles in plain words, the term under; "how sure" with its reason beside the chip; the follow-up question once, over its buttons; the accountant's note to copy, never sent; an answer from older numbers says "From numbers as of …";
  - the empty chat suggests questions from the latest run (runway, then which way MRR and Gross Burn moved), and its skills ask their question;
  - a forecast answer's evidence line reads "Built from 403 QuickBooks rows."; past numbers keep "Checked against …";
  - **every page now writes runway as saved, two decimals, rounded down** ("9.79 months", the same as Nova; it read "9.8 months", rounded up, against ADR-0042).

- **S11 · S11.4.1, Nova's real answers in the chat** (2 Dec, screens and backend, no database change; Arnav: "Yes, start piece G now", "Second, under Command Center (Recommended)", "Swap to questions Nova answers today (Recommended)", "No button for now (Recommended)", "On the practice tour (Recommended)"; this PR):
  - the Ask Nova drawer and a new full **Ask Nova** page (second in the side menu) share one chat; answers are Nova's checked answers (`POST /api/nova/ask`), streamed in, with the steps, figures as tiles that open their rows, "how sure", what's missing and a small "practice mode" note on the free stand-in;
  - a member's chats are saved: reopen, delete with Undo (kept 30 days), restore; the practice tour saves nothing. Real Claude needs the key **and** `NOVA_LIVE_MODEL=1`; until Arnav says yes it stays off;
  - every question's cost is recorded from what the model used; one question at a time per person; the chat routes take requests from the app's own pages only. The old `/ask` redirect is gone (`/ask` is the page; `/command?ask=1` still opens the drawer). Docs: [`docs/ai/wiring.md`](docs/ai/wiring.md#built-s1141-2-dec-2026).
  - from the "Test it yourself" run (Arnav: "You run it", "Open the chat, send nothing (Recommended)", "Fix it in this chat piece (Recommended)", "Open it, like Connections (Recommended)"): a figure's rows open on top of the chat drawer; long tile figures wrap; a deleted chat leaves the list and Undo shows at once; the Command Center's "Ask Nova" button opens the chat without sending; Nova's intro keeps a muted voice muted (no voice call); Ask Nova opens before a company's first numbers.

- **Wave 3 coordinator's housekeeping** (2 Dec, docs only; Arnav: "Yes, do it now"; this PR):
  - the lessons the Wave 2 streams wrote on the S9, S10 and S11 pages are in [lessons learned](docs/plan/10-lessons-learned.md) as E49–E66;
  - the decisions index gains ADR-0095 (what Nova remembers, S12.1.1); ADR-0090 and 0091 were already listed;
  - the plan copy gains [the parallel-work guide](docs/plan/parallel-work-guide.md) with its S9–S11 board, and the [recommended flow](docs/plan/09-recommended-flow.md) now says where S9, S10 and S11 stand.

- **S10 · chunk E0, three figures for the screens** (2 Dec, engine only, nothing on screen, no database change; Arnav: "Yes, all three now", "Add to the answer key", "Complete months only"; this PR):
  - every run saves the runway chart's danger line (`runway_danger_cash`: 3 × the 6-month average Net Cash Burn), MRR growth for each complete month (`mrr_growth`, in bp) and each forecast month's confidence (`forecast_lower_confidence`), so S9's screens read them instead of working them out;
  - the answer key works them out separately: 48 new rows (2,353 in all), no existing row changed; the practice run copies them. On the practice company the danger line is $225,647.13. Docs: [`docs/engine/README.md`](docs/engine/README.md), rules.md sections 5, 10 and 11.

- **S11 · S11.5.1, Nova's chats saved, with "delete this conversation"** (30 Nov, database and backend, nothing on screen; Arnav: "go for all", then "check if evrything right merge"; #448; in the cloud as `20261130162519` on "Yes, apply it", the repo file renamed to match in this PR):
  - three new tables: `conversations` (one person's chat), `conversation_messages` (every question and answer, an answer with its sources, fact packs and runs) and `nova_usage` (when each question was accepted and what it cost, kept apart so deleting a chat never resets a limit or the month's spend);
  - who reads a chat: the person and the company's owners and admins ("The person + owner/admins"), StratiqAI staff only with break-glass ("Only with break-glass (Recommended)"); deleting hides a chat for 30 days, when it can be brought back, then it is removed ("Hidden, kept 30 days"); chats over 12 months old are removed by the clean-up, which runs on demand (its nightly schedule is S13's);
  - only the server writes, for the chat's own person; starting, hiding, bringing back and removing a chat are in the audit log, never its words. Database tests: pgTAP 0020. Docs: [`docs/ai/wiring.md`](docs/ai/wiring.md#5-chats-and-what-they-cost-s1151), [`docs/data/dictionary.md`](docs/data/dictionary.md#novas-chats-and-what-they-cost-s115).

- **S11 · S11.5.2 and S11.5.3, Nova's limits and how long chats are kept** (30 Nov, backend rules only, no database change and nothing on screen; Arnav: "go for all", then "Yes, merge it"; #444):
  - a company's AI spend is capped at $20 a month ("$20 a month (Recommended)"); one person can ask 20 questions a minute and 200 a day ("20 a minute, 200 a day (Recommended)"); a chat is kept 12 months after its last message ("12 months (Recommended)");
  - pure rules with plain-English refusals ("You can ask again in 50 seconds.", "She can answer again from 1 December."); the tables that feed them and "delete this conversation" come with S11.5.1 after S10's chunk D. Docs: [`docs/ai/wiring.md`](docs/ai/wiring.md#4-limits-and-keeping-chats-s1152-s1153).

- **S11 · S11.6.3, Nova's question bank in CI** (30 Nov, CI only; Arnav: "Yes, start it now", then "Yes, merge it"; #442):
  - a step in CI's `checks` job runs the 66 questions on the free stand-in, on every push to `main` and on a pull request whose change can move an answer (Nova's code, the engine, the read API, the practice company, the answer key, the libraries or the CI file; `scripts/ai/touches-nova.mjs`); the score goes to the job summary and a bar not met fails the job;
  - the free stand-in only, no key and no network (Arnav: "Currently, use free Standin only"); a real-Claude run waits for his word on the cost. Docs: [`docs/ai/eval.md`](docs/ai/eval.md#in-ci-s1163).

- **S11 · Wave 2 chunk B, fuller answers and "how sure"** (30 Nov, backend only, nothing on screen; Arnav: "Yes, start both now", then "Yes, merge it"; #438):
  - every answer now carries, built by fixed rules from the facts it says: the steps taken, number tiles as structured data, "What you could do" with a figure each, one read-only next step, and the evidence line, the rows behind the headline number counted by the read API ("Checked against 403 QuickBooks rows."); every sentence passes the number checker;
  - "how sure": High, Medium or Low with the reason, never a percentage, on Arnav's rule ("Use this rule (Recommended)"); runway on the practice company is Low (cash runs out in November 2027, the forecast's second year);
  - the change from the month before, read from the engine's saved insights: Gross Burn (October 2026 down $2,318.88, 2.5%) and MRR (November so far down $3,600, 17.3%), with their movers; every other metric still says "not available yet";
  - the question bank: 66 questions and three new checks (evidence counts, the clarifying question only when it should, "how sure"); 66 of 66 on the stand-in; the release bar is Arnav's ("The proposed bar (Recommended)"), the new checks at 100% ("100%, like numbers (Recommended)"). No paid model call. Docs: [`docs/ai/pipeline.md`](docs/ai/pipeline.md#the-fuller-answer-s1181-s1182), [`docs/ai/eval.md`](docs/ai/eval.md).

- **S10 · chunk D in the cloud** (30 Nov; Arnav: "Yes, apply it", then "Yes, open it"; this PR): the migration applied to the cloud project StratiqAI, which stamped it `20261130154613`; the repo file takes that version (no change inside), and the [runbook's log](docs/runbooks/supabase.md) has its row (advisors: nothing new; the cloud's types equal the repo's).

- **S10 · chunk D, save with a reason and the decisions read API** (30 Nov, Wave 2; one new database function, nothing on screen; Arnav: "Yes, start chunk D"; #445):
  - `save_custom_change` writes a what-if's next version, the run the save made and the history entry with its reason, all or nothing; only the owner or an admin; two saves at once wait for each other, and a taken version is tried once more;
  - Nova's prediction is kept with each save, read by the database from that run: when the money runs out and the lowest balance, for the what-if and for Base, on the save day;
  - the server's save checks the person, the what-if and the reason, runs the full engine on today's numbers, and logs every refused save without what was typed;
  - the read API Nova (S11) and S12 use: the what-if in use, its versions, the history 20 at a time, one entry, the predictions, and the what-if line (the only read that returns it);
  - tested at Arnav's test points ("All five below"): pgTAP `0019` (CI only), and by hand on the practice company, a flat what-if runs out of money in September 2027. Docs: [`docs/engine/README.md`](docs/engine/README.md), [`docs/engine/assumptions.md`](docs/engine/assumptions.md). Not yet in the cloud (on Arnav's own yes).

- **S10 · chunk C, the rules and trial runs** (30 Nov, Wave 2; no database change, nothing on screen; Arnav: "Yes, start chunk C"):
  - what a founder may change in a what-if (revenue growth, expense growth, the two caps, up to 5 hire lines), anything else refused in plain words; the limits are proposals until Arnav settles them in Wave 3 (`@stratiq/db/decisions`);
  - the engine's Custom takes its own two caps; a trial run works a what-if out on the latest saved run, in memory, nothing saved;
  - every run redraws the latest saved what-if on the new numbers ("Redraw on new numbers"), saved under `custom` and labelled `L13-L14+custom.v<n>`; a broken what-if never holds a run back;
  - tested at Arnav's seams ("All four below"): a what-if never moves a real number on 200 practice what-ifs and 2,000 made-up companies; a trial equals the full run's line. Docs: [`docs/engine/README.md`](docs/engine/README.md), rules.md section 11.

- **S10 · chunk B in the cloud** (30 Nov; Arnav: "Yes, apply it to the cloud", then "Yes, merge it"): the migration applied to the cloud project StratiqAI, which stamped it `20261130112006`; the repo file takes that version (no change inside), the types come from the cloud, and the [runbook's log](docs/runbooks/supabase.md) has its row (advisors: nothing new).

- **S10 · chunk B, the what-if and decisions store** (30 Nov, Wave 2; database only, nothing on screen; Arnav: "Yes, start it now", then "Ran it, merge it"):
  - two new tables: `assumption_sets` (each saved version of a company's what-if: growth, caps, hires, the reason, who saved it) and `decision_events` (the decisions history: a saved what-if, a dismissed item, a confirmed bank account);
  - `engine_results` takes a saved what-if line (`custom`), for the forecast's numbers only, so it can never land on a card;
  - in the database itself: members read their own company's rows; only the owner or an admin can be named as saving or confirming (Arnav: "Owner and admins"); nothing can be changed, deleted or emptied; every new row writes an audit entry with no values in it;
  - tested at Arnav's seams ("All five below", on GitHub's throwaway database): pgTAP `0018` (45 checks) and the `0011` sweep; the code's lists held to the migration and the engine. Docs: [`docs/engine/README.md`](docs/engine/README.md), the [dictionary](docs/data/dictionary.md#what-ifs-and-decisions-s101).

- **CI · the browser tests leave the automatic checks** (30 Nov; Arnav: "Remove it from the flow as of now. I will do those browser tests"):
  - the Playwright cache, install, end-to-end and report steps are out of `.github/workflows/ci.yml` (they took about 8 of CI's 16–19 minutes); format, lint, typecheck, unit tests, the secret scan, the database and RLS tests and the build stay;
  - the specs in `e2e/` stay unchanged so they can be switched back on; every chunk now gives Arnav a numbered "Test it yourself" list, and nothing merges until he has run it.

- **S12 · Memory that compounds, planned in Wave 1** (30 Nov, docs and one decision; paused after this on Arnav's "Finish current piece, then pause"):
  - the plan on [S12's page](docs/plan/sprints/S12-memory-that-compounds-the-hero.md), chunks A–F, every block placed (the build is Waves 4–5);
  - [ADR-0095](docs/decisions/ADR-0095-memory-kinds.md), the six kinds of memory Nova keeps, accepted by Arnav ("The six in the plan (Recommended)", "Yes, accept them (Recommended)"); the memory-matching helper is a free, in-house one only ("Only the free one").

- **S10 · Scenarios and financial memory, planned in Wave 1** (30 Nov, docs only):
  - briefed on [its page](docs/plan/sprints/S10-scenarios-and-financial-memory.md): chunks A–G placed by wave, every block in one chunk (lesson E31);
  - Arnav's choices: only the owner and admins save a what-if; a saved what-if is redrawn on new numbers; the history shows everything, 20 at a time;
  - chunk A (this PR): the design page for what-ifs and decisions, [`docs/engine/assumptions.md`](docs/engine/assumptions.md) (S10.4.3), the blueprint for Wave 2's tables, rules and trial runs, with ten open points for Wave 2.

- **S9 · Dashboard on real numbers** (30 Nov, Wave 1):
  - chunk A (#431): real numbers in. The practice company keeps the practice run; every other company reads its own latest saved run (the read API), or sees "Still reading your books" with no numbers. "Data as of … · Last synced …" on every page; the practice and test-company banners; "Not ready yet" wherever a page needs facts a real run doesn't carry yet (chunk G); Nova's short welcome for a real company. Arnav directed the look: the "still reading" screen and boxes kept as they are, the banner as it is, the short welcome.
  - chunk B (#437): the shell, for real (S9.1.1–S9.1.4). The date range in the top bar (Last 3, 6, 12 months, Year to date, All; whole months) and "Compare to previous period", kept in the link (Year to date compares the same months last year); one search box (Ctrl K / ⌘K) over pages, numbers, customers and vendors, "Ask Nova: …" always last; the eye button hides every number, remembered on the computer; Viewers and Members see every page with the change buttons greyed out. Arnav directed the look (top bar, search list, blur kept as shown) and ran its "Test it yourself" list: "chunk B is fine for right now". The kept tour spec now types into the search box (lesson E23).
  - chunk C (#439): Home on the saved run (S9.2.2–S9.2.4, S9.4.1, the S9.4.2 link). Four cards, each a looked-up saved figure: Cash (Available Cash today), when the money runs out (projected runway, Base, with current runway), Net Cash Burn and MRR for the range's last whole month, with a small line of the range; "Compare" shows the earlier period's saved figure or "No earlier figure saved", never a % worked out on screen. "Explain this number" (technical name, the rule, the saved figures behind it); "Ask about this" opens Nova's chat with the question written in. The cash chart follows the range, with the Best-to-Worst band and "Lower confidence" months (13–24, or every month under 6 months of history). Action required: the tour's top 3, "Nothing needs you yet" for a real company. Real companies get the cards too. Also: a saved what-if's `custom` rows are left out of what the screens read (S10's design). Arnav directed the look (kept as shown; "Cash today", "Lower confidence").
  - chunk D (#443): the rooms on the saved run (S9.3.1–S9.3.3), following the range and Compare. Cash Forecast: the four burns (Gross, Cash, Operating Net, Net Cash) as cards with their word-list lines and "Explain", current runway (or "not burning cash"), the chart and table with one "Lower confidence" rule. Revenue: the range's last whole month plus this month so far; MRR, ARR, Active subscribers, Top customer concentration; "MRR growth isn't saved yet"; our MRR and Stripe's with each saved reason (Stripe minus ours); New, Expansion, Contraction and Churned MRR, the churn rates; Plan mix; customers. Spending: the profit and loss over the range's months, Compare's month as an "(earlier)" column, empty months kept; the top 10 vendors with initials. No month named in code. Also: the saved-run contract's wording on a saved what-if (`custom`). Arnav directed the look (kept as shown); Board Report and Health Check months move to chunk F. Arnav had the "Test it yourself" list run for him: "Yes, merge chunk D".
  - chunk E (#446): the rows behind any number (S9.3.4). Every card and table figure opens a side drawer: the figure, the numbers it is worked out from (each clickable, so the chain leads to the rows) and its first rows; "Open full table" gives every row with search, the QuickBooks / Stripe filter and a CSV of exactly the filtered rows. `GET /api/drill` runs the read API's `drillDown`: the tour reads the practice company's sample rows (worked out by the engine from its sample books, `scripts/mock-run/build-practice-sources.mts`, kept on the server); a signed-in member reads only their own company. Arnav directed the look (kept as shown).
  - piece F (#451, 1 Dec, Wave 2): quality (S9.5.1–S9.5.5), Wave 3's gate. When the newest update fails, the last good numbers stay with a note on top (a new any-status read, no database change); a note on each page that reads a source not connected yet; a friendly "This page couldn't load" box inside the shell; grey shapes while a page loads. Board Report and Health Check follow the date range's month; in January "Year to date" shows last year and says so. The "Data as of" line on phones, every page fits at 375 px, the older dialog keeps keyboard focus; the real-run previews join the accessibility list. A speed budget (2.5 s, [`docs/design/app-speed-budget.md`](docs/design/app-speed-budget.md); every page under 0.4 s) with `e2e/app-speed.spec.ts`. Analytics events with no money values, off without a key (no account). Arnav kept every look as shown; his test list run by S9, steps 1–14 passed.
  - piece G (#452, 2 Dec, Wave 2): a real company's facts on screen (S9.2.1, S9.6.1–S9.6.7). "Since yesterday" on Home (a new read comparing the two newest runs on cash, runway, Net Cash Burn and MRR, top 3; the day named in the company's time zone); the trust line on real row counts; small grey tags where a number isn't final; the engine's saved insight cards on Home and Spending; "Just landed" (paid Stripe payouts and QuickBooks bank deposits, the 5 newest from the past 7 days, the company's own only); AI and cloud spend from the saved rows ("none found" when there's none); the statement table checked against QuickBooks' own Profit and Loss (6 lines × 24 months match). The runway danger line hides until S10 saves its figure. The spending insight card now says "on spending" (Arnav's word). Arnav kept every look as shown; his test list run by S9, steps 1–12 passed.
  - piece H (#453, 2 Dec, Wave 2): the first-look test's script (S9.5.6, S9.6.9), [`docs/design/first-look-test.md`](docs/design/first-look-test.md): a 20-minute video call on Sample Co with 13 questions (S2's set plus whether founders read the honest states right), a tick sheet per founder (initials only), the pass line (cash, runway and MRR each found within 10 seconds, and each honest note read right, by 2 of 3 founders) and an empty findings table. The sessions are Arnav's and wait on founders.
  - follow-up (this PR, 2 Dec, Wave 2): S10's saved figures on screen. The runway danger line from the saved `runway_danger_cash` on real companies too (no line, and no note, when not burning cash); MRR growth as a tile beside MRR on Revenue, from the saved `mrr_growth` (Arnav: "A tile beside MRR"); the lower-confidence months from the saved `forecast_lower_confidence`. The read API's honest states read the saved confidence flag, call an empty danger amount with no history "not enough history", and no longer call a forecast month's flag the month under way (S10's review). The practice tour is unchanged.

- **S11 · Nova's brain, Wave 1** (30 Nov, backend only, no screens and no tables; #429):
  - the AI CFO package back from `parked/s11-ai-cfo` (a copy, no rebase), reading the engine's real read API (`engineRunReader` over `@stratiq/db/engine-runs`), with a new import wall: the AI reads saved runs only;
  - the tools say "not available yet" for what later sprints bring (scenarios side by side, assumptions and decisions in S10, action items in S13, the sync time, the change from last month);
  - Nova's prompt `system.v2`, the prompt and tools cached on every step, cache writes priced at their real rate;
  - safety: text from the books is quoted data, keys, tokens, card and bank numbers never reach a model, friendly refusals; "do" requests get a draft and a note for the accountant; a what-if missing its size gets one multiple-choice question;
  - the question bank: 64 questions with answer-key numbers, six checks per answer, `pnpm ai:eval`; the stand-in passes 64 of 64 against a proposed release bar (waiting for Arnav's OK). No paid model call is made.

- **S13 · Watch: Action required and the morning email** (30 Nov, Wave 1, planning; the backend, screens and email follow in Waves 2–5):
  - the plan on S13's page, chunk by chunk (A–H), every block placed;
  - chunk A (this PR): the check catalogue, `docs/engine/checks.md`: every rule with its priority, when it fires, the founder's message, how to fix it, and when it closes itself. Arnav's choices: a possible double refund is Medium, a few customers is "top 3 bring in over half", out of cash now is High.

- **S7 · Live QuickBooks** (29 Nov, on the Intuit sandbox keys; production keys and Intuit's review wait for the owner):
  - chunk A (#413): the QuickBooks half of `packages/connectors` back from parking;
  - chunk B (#414): raw QuickBooks copies become the cleaned ledger, checked row for row against the practice company's answer key;
  - chunk C (#415): the token lock and the connection's environment and approval expiry in the database;
  - chunk D (#416): "Connect to QuickBooks" (Intuit's sign-in), the first load, the nightly change feed, the monthly re-check, the webhook and "Refresh now";
  - the live connect: Sandbox Co connected to Intuit's sandbox by sign-in and read live;
  - chunk E (#417, #418): Intuit's live ledger layout read in full, the tie-out against QuickBooks' own reports, and the Connections page's QuickBooks row with Intuit's official button, as Arnav directed;
  - chunk F (#419): the owner's export reproduced (every line, every closing balance, running balances; `docs/data/qb-export-check.md`), `pnpm qb:sandbox-check`, the connector guide; the first load always reads 24 months (lesson E30);
  - chunk G (this PR): Stripe payouts matched to the QuickBooks deposits they became (26 of 26 on the practice books); the monthly re-check once a month, the change feed otherwise (lesson E32); the missed block written up as lesson E31.

- **S6 · Live Stripe** (27 Nov, on the practice sandbox's read-only key; the one-click connect waits for the owner's platform account):
  - chunk A (#405): the Stripe half of `packages/connectors` back from parking; QuickBooks stays parked for S7;
  - chunk B (#406): raw Stripe copies become the cleaned `stripe_*` rows, matched row for row with the practice company's answer key, in both Stripe shapes;
  - chunk C (#407): the connector stores on the database (migration `connector_stores`), connection secrets in Supabase Vault;
  - chunk D (#408): the sync jobs (first load, catch-up, nightly at 2 a.m. local time), the data webhook and "Refresh now"; a live read-only run put the sandbox into the test company Sandbox Co;
  - chunk E (#409): the Connections page's Stripe row is live, as Arnav directed;
  - chunk F (this PR): the checks, and our MRR inputs against Stripe's own ($17,200 both);
  - two slow sign-in browser tests marked to fix (#411, issue #410); lessons E28, E29.

- **P3 of S2: Nova's Wake and Boot** (21 Nov): ported on the practice run, shown once after the first sign-in (cookie `stratiq-intro`), with practice versions at `/design/intro/welcome` and `/design/intro/boot`; Wake carries the morning-message preview (S2.6.20). The signed-in tests mark the intro seen; a new one checks the first sign-in shows Wake once.

- **P2 of S2: sign-in, admin and onboarding in Nova's look; Nova's voice** (21 Nov):
  - S2.3.2: sign-in, password pages, health and no-access in Nova's look, with Nova's 3D orb on the signed-out pages; the admin console in Nova's look, kept simple (Arnav's choice), with a dark admin bar;
  - S2.3.1: onboarding's eight steps in Nova's look, as a clickable practice preview at `/design/onboarding`, with the "reading your books" counters (S2.6.19); spec in `docs/design/screens/onboarding.md`;
  - S2.8.7: Nova's ElevenLabs voice through `POST /api/nova/voice` (key on the server, cached, rate-limited), on by default with a remembered mute; Arnav's own demo recordings play word for word where a line matches; other lines in the demo's warm style, spoken with eleven_v4 at stability 0.5 (the demo's model, from ElevenLabs history);
  - the dev server's reload loop fixed (browser log forwarding off; lesson E24).

- **S2.2.3–S2.2.5, S2.2.7, S2.6, S2.8 · Nova's app on the practice run** (21 Nov):
  - the blue orb (Arnav: "The blue orb") and Nova's companion, briefings and voice switch (off until DEC-15); Nova's shell with his pages plus Revenue and Spending; Ask Nova with canned answers marked "demo";
  - ten screens on the practice run: Command Center, Decision Lab, Health Check, Cash Forecast (24 months, monthly), Revenue, Spending, Alerts, Memory, Connections, Board Report; the earlier rooms forward to them and their pages are kept in `(app)/_legacy`;
  - the competitor study's pieces (S2.6.1–S2.6.18, S2.6.21, S2.6.22) and the "arrives later" placeholders (S2.8), listed in `docs/design/components.md`; run facts for them (S8.8 stand-ins) built from the answer key;
  - a public practice tour at `/design/app/*` (practice company only), with browser and accessibility tests for every screen.

- **S2.2.2 · Nova's look in `packages/ui`** (21 Nov): Nova's Console tokens (Paper and Graphite), type (Host Grotesk, Atkinson Hyperlegible Mono), base pieces, the light/dark switch (light first, Arnav's "Both, start light") and charts (runway chart with case labels, a danger line and the cash-out month; mini projection; waterfall; sparkline), as `@stratiq/ui/nova`. Nova's Tailwind 3 theme is rewritten in Tailwind 4's CSS format (`styles/theme.css`): reading the old JS config through `@config` made the dev server rebuild in a loop. `/design` is Nova's gallery on the practice run; the earlier gallery moved to `/design/legacy` until S2.1.9. Browser tests for both, with the accessibility check in both modes; Hallmark's floor check is clean on the rendered page.

- **S2.2.1 and S2.2.6 · The two foundations** (21 Nov, on Arnav's "go"):
  - `reference/nova/`: a read-only snapshot of Nova's code and written docs (70 files), with a manifest; `pnpm reference:nova` refreshes it from `..\stratiqai-frontend\`, which is never changed;
  - `packages/mock-run`: the practice company's saved run, the answer key row for row (2,162 rows), with the saved-run contract (`docs/engine/saved-run-contract.md`) and three lookups that never calculate; `pnpm mock-run:build` regenerates it;
  - import walls rule 4, "screens never calculate": no import of the Nova snapshot, no engine in screens, no sums on run values;
  - `docs/design/direction.md` records Arnav's S2.1.1 direction; S2.8 (placeholders from the study) added to the plan.

- **S2.0 · Housekeeping at S2's start** (21 Nov, #391):
  - one file per sprint (Arnav): the walk's notes for S0–S2 now sit at the end of each sprint's page; the old `briefings/` copies move to `docs/plan/archive/briefings-2026-11-21/`;
  - `pnpm docs:mirror-plan` copies the competitor study's written pages (`research/`, Markdown only, with a note that the screenshots stay on Arnav's laptop) and no longer looks for `briefings/`; the plan copy is refreshed;
  - `CLAUDE.md` and `PROGRESS.md` match; the 29 old S2 issues are marked "(old)" and closed (Arnav: "if it is a conflict then mark them all and close them").

- **S0.6 · The walk's setup** (#387):
  - `pnpm docs:mirror-plan` also copies the plan's `sprints/`, `briefings/` and `archive/` folders; the plan copy is refreshed (41 files);
  - `CLAUDE.md`: every session reads `08` and `10` first; the two control phrases ("go", "Move to the next sprint"); `stratiqai-frontend`, `ai-orb`, `yc-video` and `demo-analysis` listed as Arnav's own work, not the vendors';
  - the frontend reset recorded: ADR-0035 (Nova is the base of the app; replaces ADR-0013), ADR-0036 (Arnav directs the frontend, nothing is deleted), ADR-0037 (the AI CFO is called Nova; the screens switch in S2); ADR-0029 narrowed to persona, mascot and voice;
  - PROGRESS, the decisions index, owner question 8 and the design index updated to match.

## Unreleased: stabilization (from 19 Nov 2026)

The overnight run of 19 Nov worked out of plan order, so the master plan pauses while the repo is stabilized ([plan](docs/plan/stabilization.md), [state snapshot](docs/sprints/STATE-2026-11-19.md)).

- **ST7 · Close-out** (this PR):
  - every check passes from a clean clone; a database test that counted every lead now counts only its own;
  - [`docs/sprints/STABILIZATION.md`](docs/sprints/STABILIZATION.md): what changed, every decision, the PRs, Arnav's review list, where the plan resumes;
  - the owner questions updated for Friday's call;
  - `main` tagged `stabilized`.
- **ST6 · Website on Arnav's working baseline** (this PR):
  - the W1 pages are approved as a baseline; Arnav reviews the whole site when the master plan resumes; ADR-0018 accepted;
  - prices hidden until the owner agrees DEC-16; the plans stay;
  - colours come only from the shared tokens, the social image included; the site uses the app's `MetricCard`;
  - W2.2.3 runs end to end: form → lead → admin console → both emails;
  - cfo.ai ideas saved for later, nothing built.
- **ST5 · Early S6, S7, S8 and S11 work fixed and parked** (#378, #379, #380, this PR):
  - Arnav's order after stabilization: S8, S9, S10, S6, S7, S11;
  - connectors: webhook signatures accept several `v1` values (both Stripes), the Stripe API version is pinned, QuickBooks token refresh is locked per company, Intuit's CloudEvents webhooks are read; ADR-0070–0073 accepted;
  - engine core: wrong tests fixed, golden test against the answer key wired, uncollectible invoices count in MRR;
  - AI CFO: the engine's metric names and units, a practice run built from the answer key, a number checker that never lets runway round up; ADR-0090 and 0091 accepted;
  - `packages/connectors`, `packages/ai` and their docs left `main` for `parked/*` branches; 37 issues labelled `parked`, 7 reopened.
- **ST4 · S5 data decisions** (#377):
  - Arnav decided all 20 data-meaning questions (ADR-0034, 0041–0059);
  - uncollectible invoices count in MRR while the subscription is active;
  - Best and Worst say in plain English when a rate comes from full history;
  - the answer key is regenerated and unchanged;
  - S5.2's missing tables and the practice company's uncovered cases are written down.
- **ST3 · S3 security fixes, finished S3.3 and S3.4, cloud in sync** (#374, #367, #375, #376):
  - admins can change only a teammate's role;
  - invites are set by the database and can only be cancelled;
  - one company per login;
  - audit headers from a signed-in caller are kept only as "reported";
  - the lead form rate-limits per visitor from a signed address, and allows 3 forms a day per email;
  - the admin console is reviewed and hardened;
  - the cloud has all 13 migrations with matching versions;
  - Arnav accepted ADR-0060 and ADR-0100.
- **ST2 · S2 design, Arnav's decisions back** (#373):
  - vision session moved later;
  - principles and sidebar rooms kept as drafts;
  - "AI CFO" is a placeholder and ADR-0029 is open again;
  - 12 screen specs un-frozen;
  - S2 issues reopened and labelled;
  - prototype parked on `parked/s2-6-prototype`.
- **ST1 · S0 and S1 cleanup** (#370, #371, #372):
  - one-sprint-at-a-time rules in `CLAUDE.md` and `docs/process/`;
  - lane machinery removed;
  - truthful PROGRESS;
  - Arnav accepted the 12 S0 tooling ADRs;
  - typecheck no longer fails on stale local builds;
  - CI actions and gitleaks pinned;
  - no every-minute job;
  - health details only on localhost;
  - blocked S0 issues say who unblocks them.
- **ST0 · Freeze and safety net:**
  - `main` tagged `pre-stabilization`;
  - unmerged worktrees saved as `rescue/*` branches;
  - `docs/plan/` made a copy of Arnav's master plan;
  - the state snapshot written (#369).

## Merged by the overnight run (19 Nov 2026), not yet signed off

These pieces are on `main`. Their sprints aren't finished, and some decisions in them are reopened during stabilization.

- **S2 (part):**
  - design principles, familiarity study and information architecture (#297–#299);
  - design system v1 in `packages/ui`, with a gallery (#361);
  - draft screen specs (#362).
- **S3 (part):** data model for people and companies (#308); sign-in flows on Supabase Auth (#364).
- **S5 (part):** data decisions (#357); metric source map as code (#366); practice company and answer key (#359).
- **S6, S7 (ahead of plan):** connector libraries for Stripe and QuickBooks (#300, #355, #360, #368). Not wired to the app.
- **S11 (ahead of plan):** AI CFO tools and answer pipeline (#358, #365).
- **W1, W2:** website story drafts (#296); website built locally (#363).
- Prepared checklists for S15, S16 and W3 (#295).

## S1 · Skeleton that runs (19 Nov 2026)

- Monorepo: two Next.js apps, nine packages, import walls.
- Supabase local with RLS on by default; Inngest dev server; two separate Stripe webhook routes; `pnpm dev`; `/health`.
- CI on GitHub Actions, required on `main`; secret scanner and commit message check before every commit.
- See [the log](docs/sprints/S1.md).

## S0 · Home base (19 Nov 2026)

- Repo home, docs skeleton, plan, CLAUDE.md, labels, milestones, issues.
- 34 ADRs, access register, reference library, spike reports.
- Blocked: Intuit account, Stripe platform and billing accounts, owner call. See [the log](docs/sprints/S0.md).
