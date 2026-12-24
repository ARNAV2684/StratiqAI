# Direction: Arnav's words on each frontend piece

Back to the [design index](README.md) · the sprint: `docs/plan/sprints/S02-the-frontend-nova-based-directed-by-arnav.md` (S2.1)

Every look decision for S2 is written here, quoted, with the date, before anything is built (ADR-0036, lesson E03). The full conversation is in the walk section at the end of S2's page.

## S2.1.1 · Nova as a whole (21 Nov 2026)

After seeing Nova running at `localhost:5173`:

> "Okay, this is nice. I know what Nova we have made, and for the skills, it's fine. Use the skills. Use the dashboard which we have made as the base as of now. What I want is, as we have mentioned in the plan also, you will use the reference and the flow which we have found from the analysis of the 30 companies, the features too, even if it is a placeholder. Your guide, or your references, or your help from where you take will be: the skills which you have mapped to each of the tasks; the reference base of the Nova which we have; the whole analysis we did of the 30 companies."

What it means for the build:

- **Nova is the base, as it is today.** Its look ("Console": Paper and Graphite, amber for a person, cool blue for an instrument, Host Grotesk and Atkinson Hyperlegible Mono, one big reading per screen), its screens and its flow are ported as they are. Arnav redirects any piece when he sees it running.
- **Three guides for every piece:**
  1. the skills mapped in S2's page ("Tools for S2"), with **Hallmark always on**;
  2. Nova itself: the snapshot in [`reference/nova/`](../../reference/nova/MANIFEST.md) and its design system (`reference/nova/docs/01-DESIGN-SYSTEM.md`);
  3. the 30-company study: `docs/plan/research/stratiqai-competitor-analysis.md` and `docs/plan/research/competitor-screens/README.md`.
- **The study's features go in, even as placeholders** (S2.6, S2.7, and S2.8, added on his "Yes, add all 7"). A placeholder is marked "Arrives later"; nothing pretends to work.
- **Numbers come only from a saved run** ([saved-run-contract.md](../engine/saved-run-contract.md)); Nova's in-browser maths is not ported.

Still to come in S2.1, piece by piece as each is shown running: the look and mascot (S2.1.2), each screen (S2.1.3), the companion (S2.1.4), the sidebar (S2.1.5), onboarding (S2.1.6), the admin console (S2.1.7), the website (S2.1.8), and what happens to what isn't kept (S2.1.9).

## The redesign · Glass and Nova (8 Dec 2026)

Arnav sent his own design for every page (`StratiqAI-polished.zip`) and set the goal:

> "My goal is to only change the look of the app. Everything else works the same way as it worked on the older dashboard."

It is built in ten steps on the branch `redesign-glass-nova`, each on his go (`master-plan\REDESIGN-PLAN.md`). **Step 2, the look** ("Go, start step 2"):

- **Two looks:** Glass (light, in Onest) and Nova (dark, in Host Grotesk) replace Paper and Graphite **in the app only**. The website keeps Paper and Graphite.
- **Where:** `packages/ui/src/nova/styles/glass.css`, loaded after `nova.css` by the app alone. It keeps the app's token names, so no page was rewritten. The moving cloud is `apps/app/src/components/look/`.
- **Figures** are set in the reading face, as in his design; Atkinson Hyperlegible Mono is no longer loaded.
- **Changed from the mockup:** quiet text, red and blue are a little stronger, because the mockup's were too faint to read over the blue patches. Every text measured at least 4.5 to 1.

**Step 3, the menu and header** ("Start step 3"):

- **Menu:** a glass card that stays in view, the open page in solid colour, Alerts with a red count, Settings at the bottom, then the company and sign out. On a phone it is still the pop-out menu.
- **Header:** search, Ask Nova (on every page), feedback, hide numbers, the Glass or Nova switch, and a link to Settings. Under it, Brief me, the Nova and voice switches, and the date range. The voice goes off with Nova, can't be pressed while she is off, and comes back as the person had left it (Anshuman's review, 23 Dec 2026, item 01).
- **Search** (Ctrl K) is a list over the page: pages, numbers, customers, vendors, switch the look, hide the numbers, and "Ask Nova" last.
- **Under every title:** when the numbers were last read, and from where (QuickBooks, Stripe). `apps/app/src/components/nova/shell/fresh-line.tsx`.
- **Changed from the mockup:** the StratiqAI logo stays the one Arnav chose on 4 Dec. Visual Lab joins the menu in step 8 (and leaves it on 10 Dec, its charts moved onto their pages).

**Step 4, the money pages** ("Start step 4"): Command Center, Cash Forecast, Revenue, Spending and Health Check in his design.

- **Where:** the charts are `apps/app/src/components/charts/` (they draw the saved figures they are given and work out only positions on the screen), the page pieces `apps/app/src/app/pages.css`, and the smoke behind a dark card `apps/app/src/components/look/smoke.tsx`.
- **Kept:** everything the old pages had. What has no place in the mockup (the four number cards, Action required, what changed, Just landed, the four burns, the customer and movement tables) sits under the new sections. The last sync shows under the title, not three times.
- **Nova off still means no orb:** in the Nova look, the ring of 24 months then holds the number of months instead.
- **Changed from the mockup,** because the figure isn't saved and a screen never calculates: the revenue-cover ring says "$X of $Y", not a percentage; the hundred dots give dollars, not "out of every $100"; the track record gives both amounts, not "% off"; customer bubbles are coloured by price, not plan. "Customers to break even" and "When to start raising" wait for step 8.
- **The cash chart** draws the other two cases as dotted lines; the old shaded band between Best and Worst is gone.

**Step 5, the Nova pages** ("Start step 5"): Ask Nova, Decision Lab and Memory in his design.

- **Where:** the pages keep their files; the new charts are `apps/app/src/components/charts/what-if.tsx` (the 24 months, right now and with the what-if; what each change does) and `calls.tsx` (Nova's cash calls against what happened), and the styles are in `pages.css`. The cash chart takes a what-if line (`custom`).
- **Ask Nova:** the chat is a dark room in both looks, with the orb over it (none with Nova off; the corner Nova steps aside on this page). After an answer the room shows the question with the answer under it. How long the money lasts is a row of 24 blocks.
- **Decision Lab:** "Try one of these" only fills in the editor; every figure still comes from the trial run. The growth caps fold away.
- **Memory:** the decisions' filter is pills; the cash calls' table is under "Show every call".
- **Changed from the mockup:** his four example what-ifs carry no months beside them (each would be a trial run of its own) and are worded to be true for any company ("Spending grows 4% a month"). "How Nova got this" stays folded (his choice of 2 Dec). "What Nova never does" says only what the privacy note promises. Left out, as agreed: pinning, "Make it the plan", downloads.

**Step 6, the setup pages** ("Start step 6"): Connections, Settings and Team in his design; the waiting and error screens in the same look; sign-in, welcome and onboarding in the new colours, layout kept.

- **Connections:** the data flow is a picture (`connections/data-flow.tsx`) that follows the list under it: disconnect a source and its wire stops. Its counts are the saved run's own (ledger lines, Stripe records, saved figures); with no run there are none. The four steps it replaced fold away under it. Every status, button and line of the old table is in the list (`source-row.tsx`).
- **Settings:** "Pick a look" and "Hide numbers" are the header's two buttons again, with a picture; decimal places stays. **Background graphics** sits under the two looks (Anshuman's review, 23 Dec 2026, item 07): off gives pure white in Glass and a solid near-black in Nova, with no moving cloud, smoke, glow or blur, and the same layout, charts and numbers. It is remembered in this browser by a cookie, like the look (`lib/shell/background.ts`); the plain colours are in `app/pages.css` under `data-graphics='off'`. The team is on this page and still at `/settings/team` (`settings/team/team.tsx` reads, `team-view.tsx` draws).
- **Waiting and errors:** "Still reading" is a dark card with Nova at work, the loading shapes are glass, and the failed-update and not-connected notes share one style (`.note`). The words are unchanged.
- **Previews without signing in:** `/design/app/settings?team=owner` and `?team=viewer` (a made-up team); Connections takes the same `?quickbooks=` and `?stripe=` states as before.
- **Changed from the mockup:** today's descriptions, statuses and last-sync lines stay, and Intuit's own green button stays unchanged (their rule). Left out, as agreed: the morning brief's time, downloads, deleting the workspace, "Tell me when".

**Step 7, Alerts and the Board Report** ("Start step 7"): both were "Coming soon" for a real company; both are live, and "Soon" is gone from the menu.

- **Alerts:** a real company sees the open items its checks saved (`action_items`, S13), read with the signed-in person's own client (`readOpenItems`). Alerts, Command Center's "Action required" and the menu's count share one list (`lib/alerts/alerts.ts`). High is a dark "Act now" card, medium is "Take a look when you can", low is "Good to know". Several findings of one data check read as one ("5 accounts"), each still listed. A list that couldn't be read says so, never "nothing needs you".
- **What Nova checked:** the run's own checks (`lib/run/book-checks.ts`), on Alerts and on Health Check, where it was "Coming soon" too. A check the run didn't make is left out.
- **Board Report:** `lib/report/update.ts` drafts the update from saved rows for the practice company and real ones; a sentence whose rows are missing is left out. The paragraphs can be changed on the page (not saved). An empty "Where you can help" isn't copied or printed. The whole sheet, cover included, is plain white in both looks, and every page prints dark words on white (Anshuman's review, 23 Dec 2026, item 07).
- **Changed from the mockup:** its two "Act now" cards (runway, spending) come from no check, so they aren't here. The checks' advice to "dismiss" an item reads "there's nothing to do", as there is no such button yet. The update keeps ARR, Runway and "What changed" from the old one. Left out, as agreed: mark reviewed, forward to accountant (the tour keeps its pretend ones), the brief's time, Slack.

**Step 8, the new charts** ("Start step 8"): the six of the Visual Lab, in a menu page of their own (`/visuals`), "When to start raising" on Cash Forecast (it follows the chosen case) and "customers to break even" on Command Center. The figures are the engine's ([rules.md section 22](../engine/rules.md)), from the saved run; `lib/visuals/visuals.ts` looks the rows up and says them; `components/charts/lab/` draws.

- **Changed from the mockup:** the futures say how many of 1,000 run out (not "nine in ten"), and replay the same income and spending changes the forecast uses. "Lasts all 24 months" instead of "never runs out". The burn multiple takes customers who left off. Customer layers show who left. The burn clock carries an "Estimate" tag. Break-even is in average customers: plan prices aren't saved.
- **A square on the runway map** opens the Decision Lab with that growth filled in (`/lab?in=12&out=4`).
- **Left out:** "Could live on …" and "All visuals", the mockup's own notes.

**The charts on their pages (10 Dec 2026)** (Arnav: "Visual Labs: remove section, move charts as below"; "Go, as planned"): the Visual Lab page and its menu tab are gone, and `/visuals` forwards to Command Center. Each chart sits on the page it belongs to, drawn by `components/charts/lab/lab-cards.tsx`:

| Chart                  | Page                          | Where                                                                                               |
| ---------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------- |
| Customer layers        | Revenue                       | after "How MRR moved", before "Customers"                                                           |
| The burn multiple      | Health Check                  | after "Vital signs"                                                                                 |
| The race to break-even | Health Check                  | after the burn multiple; Best and Worst are named, and a red dot marks where a case's cash runs out |
| The burn clock         | Spending                      | after the hundred dots                                                                              |
| The runway map         | Decision Lab                  | under "The cases"; a square fills the editor with its growth and brings it into view                |
| A thousand futures     | none for now ("drop for now") | its card stays in `lab-cards.tsx`, unused                                                           |

Health Check's "arriving later" card no longer lists the burn multiple. A `/lab?in=12&out=4` link made before still opens with its growth filled in.

**Step 9, the full test** ("Start step 9"): every number against the old dashboard's record (0 wrong), every control pressed on a desktop in Glass and on a phone in Nova, accessibility in both looks, and a production build inside the speed budget. Fixed:

- Pages moved 6px when the font arrived. Until it does, a stand-in (Arial at the font's own measurements, `glass.css`) holds its place.
- In Nova, the header's search box couldn't be read over the board report's white page.
- The browser tests still expected the forecast from before 5 Dec (ADR-0101) and the old look's names.
