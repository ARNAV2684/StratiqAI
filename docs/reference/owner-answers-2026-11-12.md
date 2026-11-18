# Owner's questionnaire answers (12 Nov 2026)

Back to the [reference index](README.md).

This is the full text of "StratiqAI V1: questions for the owner" with the owner's (Anshuman's) replies, converted to markdown from the Word document. Nothing is summarised. Question numbers are kept. The original `.docx` stays on Arnav's laptop and in Drive.

Reference only since 18 Nov 2026: Arnav holds product authority. Where this page and the [master plan](../plan/README.md) differ, the plan wins (for example L6 one-click Stripe replaces Q15, and L14 changes the 7-day window in Q6 to 10 days). For the calculation rules pulled out of these answers, see the [engine rules digest](engine-rules-digest.md).

---

## Original title: StratiqAI V1: questions for the owner (draft)

Nov 11, 2026 · @Arnav Gupta

Owner responses added Nov 12, 2026. Green "Owner's answer" lines are Anshuman's replies. All 23 questions are answered. We will go through them together on our call.

These 23 questions settle every contradiction and gap found in the Drive folder, the POC code and the V1 Deliverables sheet, so V1 can be built without guessing. Each question says what disagrees, why it will cause trouble, four options, and the option we recommend. If you agree with a recommendation, write "R" in the answer sheet at the end. Questions marked Hard rule touch one of your client-decided rules; nothing changes there unless you say so.

### A. Rules for live data

Your rules were written for uploaded files. V1 replaces files with live connections, so six rules need restating.

#### Q1. Which data may feed a number once it arrives live? (Hard rule 12)

**What disagrees.** Rule 12 says only three files may feed a number: QuickBooks Transaction Detail, P&L by Month and the Stripe Subscriptions export. With live connections there are no files. The connection can also see invoices and bills, which rule 12 says are never read.

**Why it matters.** The data design cannot be finished until we know which live records may reach a formula. If we fetch too little, adding banking or receivables later means loading every customer's history again.

- A. The same three data sets, now live. Nothing else is fetched.
- B. The same three data sets feed the numbers. Invoices, bills and payments are also fetched and stored, but no formula reads them until you say so.
- C. Lift the rule now: invoices and bills may feed numbers in V1.
- D. Keep the rule literally: numbers come only from uploaded files, and live connections are for display.

**Recommended:** B. Your rule stays intact for every number, and V1 stays ready for banking without a second load of history.

**Owner's answer:** B, expanded. Fetch and store all the relevant QuickBooks and Stripe data, clean it into our one internal format, and keep it in our own central repository. Rule 12 as written is retired for live data. In its place we write a new rule (explained below).

- Keep two copies of everything that arrives. First, a raw copy, stored exactly as received, so we can always go back and check what QuickBooks or Stripe really said. Second, the cleaned canonical copy, with source IDs, currency, dates, cash vs accrual and links between records. The canonical copy is the one the engine, the chat and (later) decision memory read.
- Invoices, bills and payments are fetched and stored from day one. But no number is allowed to use them until I approve it. This answers the audit's worry: no stored data can feed a number by accident.
- The new rule is a "metric source map". It is a table with one row per V1 metric. For each metric it says which stored data the metric may use, which exact field it comes from, the edge cases, and a test the number must pass. I will define the metrics and their inputs in finance terms. Claude and you work out the exact field names from the QuickBooks and Stripe documentation, and you confirm them on sandbox data. I check the results against the QuickBooks and Stripe screens.
- Starting list of what to fetch. QuickBooks: chart of accounts, transaction ledger lines, P&L and Balance Sheet reports, invoices, bills, payments, customers, vendors, journal entries, transfers, and the "what changed" feed. Stripe: customers, subscriptions, invoices, charges, refunds, balance transactions, payouts, products and prices, and disputes. This list comes from how the two services organise their data, so please test it in the sandbox and tell me what is missing or never used.
- Decision memory (assumptions, decisions, conversations) is a separate layer on top of this store. It is not part of the financial data repository. We settle what it means in V1 at Q11.

**What this changes for you.** Q2 and Q3 are no longer blocked by rule 12, because the data they need will already be stored. They are now decisions about which stored data a metric reads, and we settle those in the metric source map.

#### Q2. MRR: subscription amounts or invoice amounts? (Hard rule 12)

**What disagrees.** The formulas doc and the POC read MRR from Stripe subscriptions. Your No-QBO spec and the Northstar answer key expect numbers that only come out right from invoice amounts. For July 2026 the subscriptions give $17.2K and the answer key says $17.3K. The cause: a subscription record holds only today's price, so past upgrades and downgrades are lost (Atlas +$600 in February, Delta −$500 in June).

**Why it matters.** The engine cannot be called verified while the rule and its expected answers disagree. Any founder with upgrades or downgrades would see wrong MRR history, expansion and contraction.

- A. Subscriptions only. The answer key is changed to match ($17.2K). Past upgrades and downgrades are not shown.
- B. Subscriptions only, but we record MRR month by month from the day of connection. History before that day stays approximate.
- C. Invoice amounts for each subscription period. This matches the answer key in all 12 months. It needs rule 12 widened to include Stripe invoices, for MRR only.
- D. Subscriptions for the number. Invoices are used only to warn when the two differ.

**Recommended:** C. It is the only option that matches your own expected numbers. It needs your explicit approval because it widens rule 12.

**Owner's answer:** C, with three rules. MRR is calculated from the amounts actually invoiced for each subscription period, not from the subscription's current price. A subscription record only shows today's price, so past upgrades and downgrades (Atlas +$600 in February, Delta -$500 in June) are lost. Invoices keep that history. This matches the expected answer key in all 12 months.

- Net of discounts. MRR is what the customer is billed for the recurring plan after discounts.
- Recurring items only. Tax and one-time charges (such as setup fees) are not part of MRR.
- Annual plans are divided by 12. An annual invoice of $14,400 counts as $1,200 a month for the 12 months it covers.
- Refunds and failed payments do not change MRR. They are cash events, not changes to the plan.
- Invoices are already fetched and stored under Q1, so nothing extra is needed. In the metric source map, MRR gets a row that reads Stripe invoice lines linked to a subscription. This is the explicit approval to widen the old rule 12 for MRR.

Northstar's expected MRR series is the test. Once this is built, it should match every month.

#### Q3. Runway: the monthly method or the day-by-day method? (Hard rule 12)

**What disagrees.** The Cash-Flow Projection spec (21 Aug) is monthly: cash divided by the 6-month average burn, projected up to 24 months. The POC follows it. Runway Rules v1.0 (1 Sep) is day-by-day, built from dated invoices, bills and payroll, with a cash floor. v1.0 needs invoices and bills, which rule 12 forbids and the V1 sheet leaves out. The investor Narrative's $220K example only works with the v1.0 method.

**Why it matters.** Two methods give two runway numbers for the same company. No sample company has the data v1.0 needs, so it could not be tested.

- A. V1 uses the monthly method only. v1.0 is parked with no date.
- B. V1 uses the monthly method. v1.0 is the first project after V1, using the invoices and bills stored under Q1-B.
- C. v1.0 replaces the monthly method in V1. Rule 12 is lifted and V1 grows.
- D. Both runways are shown side by side.

**Recommended:** B. One runway number in V1 under your current rules, with the data for v1.0 already being collected.

**Owner's answer:** B, with the following for V1. V1 uses the monthly method from the Cash-Flow spec. The day-by-day method (Runway Rules v1.0) comes right after V1. I want a forward-looking runway as the headline, not only a backward-looking average.

- Projected Cash Runway is the headline number. It is the month in which the projected cash balance first reaches zero, using the projection in Section 4 of the Cash-Flow spec.
- Current Runway (cash divided by the 6-month average Net Cash Burn) is shown next to it as a reference. If the two differ, that is a useful signal, as the spec says. Both are labeled clearly.
- Net Cash Burn here includes everything that leaves the bank, including loan payments, interest and owner distributions (see Q7).
- Show a range, not a single point: a base case, an optimistic case and a pessimistic case.
- Start the projection from the average of the last 3 complete months, not only the latest month, so one unusual month (for example an annual plan paid at once) does not distort the base.
- Add a confidence label: how many months of history were used, whether the growth rate was capped, and whether financing is in the baseline.
- Backtest before release. Run the formula as of 6 months ago and compare its projection with what actually happened. V1 does not go to design partners until it passes on the sandbox company (Q19), which therefore needs at least 24 months of history.
- After V1: build the fuller day-by-day forecast on the invoices and bills we are storing. Before building it, three fixes are needed. Add debt payments and owner distributions as explicit lines. Add future subscription billing as an expected inflow, since the formula as drafted only counts invoices already issued. Replace the fixed 60/40 collection weights with a collection rate learned from each customer's history. It also needs backtesting.

Separate note for me, not for the build: the investor Narrative's $220K runway example only works with the day-by-day method. I will decide how to handle that on my side.

#### Q4. A live connection and an uploaded file: which one counts? (Hard rule 15)

**What disagrees.** Rule 15 allows one active file per report type, and a re-upload replaces the old one. The Month-1 plan keeps upload as a permanent fallback and calls live data "preferred". The V1 sheet does not mention upload.

**Why it matters.** If a company has both a QuickBooks connection and an uploaded QuickBooks file, the same transactions could be counted twice, or two screens could read different sources.

- A. Live only. Upload is removed from the product.
- B. One active source per data type. Once a tool is connected, the live data is the source and upload is switched off for that type. Without a connection, upload works as today.
- C. Both stay active, and live data wins wherever they overlap.
- D. Upload is used only to add history older than the live connection reaches.

**Recommended:** B. This is rule 15 restated for live data. We keep upload internally for test companies in every case.

**Owner's answer:** B, with two rules. Once a tool is connected, live data is the one source for that data type and upload is switched off for it. Without a connection, upload works as it does today. Upload also stays available internally for test companies.

- Nothing is deleted when a founder connects. Earlier uploaded data is kept and marked as replaced by the live source, so history and audit trails stay intact.
- A broken connection does not switch back to upload. The app keeps the last synced data and shows a "data may be out of date" notice, so numbers never silently change source.
#### Q5. QuickBooks: where do the numbers come from? (Hard rule 13, technical)

**What disagrees.** Rule 13 says Transaction Detail drives the numbers and the P&L only double-checks. QuickBooks offers two kinds of live data: reports, shaped like today's exports, and individual records such as each invoice, bill and journal entry. Month-1 plan task 1.7 notes they do not map one-to-one and leaves the choice open.

**Why it matters.** The engine is proven on the report shape. Rebuilding the ledger from individual records is a much larger job and a new source of errors. Reports alone do not say what was edited or deleted, which V1 requires.

- A. Reports only. Pull the transaction and P&L reports again on every sync.
- B. Records only. Rebuild the ledger and the P&L ourselves from individual records.
- C. Both. Transaction lines from the ledger report drive the numbers, the P&L report double-checks them, and QuickBooks' "what changed" feed tells us which periods to pull again.
- D. Records drive the numbers, and reports only double-check.

**Recommended:** C. It keeps rule 13 word for word, reuses the proven engine, and still catches edits and deletions. We confirm it with a short test in a QuickBooks sandbox before building. Tushar may want to weigh in.

**Owner's answer:** C, subject to a sandbox test. Transaction lines from QuickBooks' live ledger report drive the numbers, and the P&L report double-checks them. This keeps rule 13 as written. QuickBooks' "what changed" feed tells us which periods to pull again, so edits and deletions are caught.

- Condition: before building, run a short test in a QuickBooks sandbox to confirm the live report reproduces today's uploaded export (running balances, full history, same totals). If it cannot, come back to me before choosing another approach.
- Available Cash keeps reading the last running balance of each bank account from the report.
- Individual records (invoices, bills and so on) are stored under Q1, but they do not drive the V1 ledger numbers.
- No separate review by Tushar for V1, so the sandbox test is the safety check.
#### Q6. Two meanings of "duplicate" (Hard rule 8)

**What disagrees.** Rule 8 says duplicate-looking transactions are counted, never removed. The V1 sheet asks for "no duplicates". These are two different things. Rule 8 is about two real-looking entries in the books, such as Northstar's Apple $8,200 paid from two banks. The V1 sheet is about the same record arriving twice from a sync.

**Why it matters.** Unless the two are written down separately, fixing one will break the other: real transactions get removed, or synced records get loaded twice.

- A. The same record synced twice is stored once, matched by its source ID. Look-alikes in the books are counted, with no notice.
- B. As A, plus a "possible duplicate" notice on look-alikes. Nothing is removed.
- C. As B, and the founder may exclude a look-alike, with the reason kept in history. This changes rule 8.
- D. Look-alikes are removed automatically.

**Recommended:** B. Rule 8 holds, the V1 sheet holds, and the founder gets a hint to fix their books.

**Owner's answer:** B, with a 7-day default and a Needs review list. The two meanings of "duplicate" are written down as two separate rules.

- Sync duplicates. The same record arriving twice from a sync is stored once, matched by its source ID.
- Look-alikes in the books are counted and never removed, so rule 8 holds. Each one gets a "possible duplicate" notice. Default definition: same vendor or customer, same amount, dates within 7 days of each other, different record IDs. The notice is display only and changes no number.
- Needs review list. I want a "Needs review" list as its own "Action required" screen in V1, sorted by priority, like the "Action required" section on the demo. Each item has a plain-English message, a High, Medium or Low tag, a link to the records involved, and a status (open, or dismissed with a reason that records who and why). Severity is set by fixed rules, not by the AI.
- In V1 the list only collects what V1's checks already produce. High: a broken connection or stale data, a failed data check. Medium: a possible duplicate, a revenue mismatch over 10%, a capped growth rate, a bank account to confirm. Low: uncategorized transactions over 10%, an "Opening Balance" setup entry, test-mode records ignored.
- Daily email alert in V1. One email a day, sent after the nightly refresh, only for new High and Medium items from this list. No repeats of items already emailed. Email only, no push notifications. Fixed rules, no AI.
- Not in V1: alerts about metric swings (for example burn up 25%), alert thresholds and scheduling, runway alerts, Risk Radar. Those come later, once I decide the thresholds.
- Please size the Needs review list and tell me what it adds to the timeline.

Northstar's Apple and SaaS North payments become the test of rule 8: they are flagged and still counted.

### B. Engine definitions

The five engine specs were written over three weeks and disagree with each other in places. These four questions pick one definition each.

#### Q7. Burn: one meaning per name (Hard rules 3 and 9)

**What disagrees.** "Cash Burn" means three things across your specs: operating money out with financing left out (QBO doc), all money out including loan repayments, interest and owner payouts (Cash-Flow spec), and money out minus money in (No-QBO doc). "Gross Burn" means P&L expenses plus COGS in two specs and cash paid out in two others. The QBO doc also still says interest counts in Net Burn, which your two-burn rule of 25 Aug replaced. The Gross Burn basis is still open in the decision log (DL-061).

**Why it matters.** A founder who sees "burn" in two places with two values stops trusting both. The chat would quote whichever definition it was given.

- A. Four fixed names. Gross Burn = P&L expenses plus COGS. Cash Burn = all money that left the bank, including loan repayments, interest and owner payouts. Operating Net Burn = the dashboard card. Runway Net Cash Burn = what runway divides by.
- B. As A, but Cash Burn leaves out loan repayments, interest and owner payouts.
- C. Three names only. Cash Burn is not shown in V1.
- D. Keep today's labels and explain the differences in tooltips.

**Recommended:** A. It follows rule 9 and the two-burn rule, and Cash Burn then matches the money-out side of the runway figure.

**Owner's answer:** A, four fixed names. Each name has exactly one meaning everywhere: in the specs, on the screens and in the chat.

- Gross Burn: P&L Cost of Goods Sold plus Expenses (accrual, operating only). Other Expenses is excluded.
- Cash Burn: all money that left the bank accounts, including loan principal, interest and owner distributions. Credit card payments and transfers between the company's own accounts are excluded, because the purchase is already counted and own-account transfers net to zero. Cash Revenue is money in, excluding transfers and financing inflows.
- Operating Net Burn (the dashboard card): operating cash outflows minus operating cash inflows, with all financing left out.
- Net Cash Burn (what runway uses): Cash Burn minus Cash Revenue. Runway uses everything that leaves the bank, because cash runs out whatever the money was spent on.
- Why the old documents differed: the QBO and Cash-Flow specs had a P&L to work from. The No-QBO spec (Stripe and bank only, no P&L) and Runway Rules (a cash-ledger approach) had to use bank cash instead. V1 is QuickBooks plus Stripe, so only the accrual Gross Burn applies. When bank-only support arrives later, the cash-based version gets its own name, such as "Operating Cash Outflows", and never "Gross Burn".
- Fix the leftover wording in the QBO Financial Logic doc: its statement that recurring interest counts in Net Burn is out of date. Under these definitions interest is in Cash Burn and Net Cash Burn, not in Operating Net Burn.
#### Q8. How far ahead does the forecast go?

**What disagrees.** The Cash-Flow spec projects monthly, up to 24 months. Runway Rules v1.0 uses 18 months by default, adjustable from 3 to 36. The Architecture PDF shows a 13-week forecast as "live today", but it is not in the code. The new Nova design also shows a 13-week view.

**Why it matters.** The forecast screen, saved forecasts and the chat need one horizon. A weekly 13-week view only means something with dated invoices and bills, which rule 12 excludes.

- A. Monthly, up to 24 months, as the code does today.
- B. Monthly, 18 months by default, and the founder can choose 3 to 36.
- C. Monthly for 24 months, plus a 13-week weekly view in V1.
- D. A 13-week view only.

**Recommended:** A. We also correct the "live" label on the 13-week forecast in the Architecture PDF.

**Owner's answer:** A. The forecast is monthly and runs up to 24 months, as the code does today. Months 13 to 24 are labeled as lower confidence (see Q3).

- If cash does not run out within 24 months, show "more than 24 months" and the lowest projected balance, not an invented date.
- The 13-week weekly view is not in V1. It only means something with dated invoices and bills, so it comes with the day-by-day method after V1.
- Re-label the Architecture PDF so the 13-week forecast shows as planned, not live.
#### Q9. Which growth rate drives the forecast?

**What disagrees.** Four methods exist. The Cash-Flow spec uses the average month-over-month change from the P&L, capped at ±20%. Runway Rules v1.0 uses a trend line over 6 to 12 months after seasonal adjustment. Decision log DL-075, a Designli product-owner ruling of 21 Aug, uses AI-generated rates. The code of 31 Aug follows the Cash-Flow spec and marks the AI path "pending product decision".

**Why it matters.** Each method gives a different forecast from the same data. AI-generated rates also break the principle that the AI never calculates.

- A. The P&L average, capped at ±20%, as the default. The founder may override it, and the override is saved with a reason.
- B. The trend line with seasonal adjustment from v1.0.
- C. AI-generated rates, as in DL-075.
- D. No default. The founder must enter a growth rate.

**Recommended:** A. It is your own spec and what the code does. DL-075 is then marked as replaced.

**Owner's answer:** A, with two-stage caps. The growth rate is the average month-over-month change from the P&L (Section 3 of the Cash-Flow spec), with a cap that tightens in year two.

- Months 1 to 12: growth is capped at 20% a month. Months 13 to 24: capped at 10% a month. The caps apply to revenue growth and burn growth, in both directions.
- Any month where the raw rate exceeds the cap is flagged to the founder on screen, with the raw rate and the cap shown.
- A founder can change the caps only inside the Custom scenario (Q12 and Q13). The reason is saved in the financial memory with the author and date.
- DL-075 (AI-generated growth rates) is marked as replaced. The AI explains numbers and never produces them.
- For reference, if the raw rate sat at the cap every month for 24 months, the figure would multiply by about 28 times. Most companies will not hit the cap.
#### Q10. The revenue warning when an annual plan is booked in one month (Hard rule 11)

**What disagrees.** Rule 11 warns once if Stripe MRR and P&L income differ by more than 10%. In the Northstar books, one customer's $14,400 annual plan is booked as income in a single month. September 2025 shows income of $18,900 against MRR of $5,700, and the warning fires from September to December. A real founder whose books do not spread annual plans will see the same.

**Why it matters.** A warning that fires for months for a known reason gets ignored, and then it misses a real problem.

- A. Keep it as is. The warning is correct: the books do not match recurring revenue.
- B. Keep the rule, and have the warning name the likely cause: "an annual plan was booked in one month". The yearly interval on the subscription tells us.
- C. Spread annual plans over 12 months on the P&L side before comparing.
- D. Skip the check in months that contain an annual plan.

**Recommended:** B. The rule is unchanged and the message becomes useful.

**Owner's answer:** B. Rule 11 stays as it is: one warning if Stripe MRR and QuickBooks income differ by more than 10%. The warning now names the likely cause when it sees one.

- If a subscription has a yearly billing interval and the income shows up in one month, the warning says so. Suggested wording: "QuickBooks income differs from Stripe MRR by more than 10% this month. A likely cause is an annual plan recorded as income in one month. Check whether annual plans are recognized over the service period."
- Correct accounting books an annual prepayment as deferred revenue and recognizes it monthly. Northstar's one-month booking of the $14,400 plan is therefore a known accounting error. It stays in the test data on purpose, to prove the warning fires and names the cause.
- The warning is a Medium item in the Needs review list (Q6).
### C. Memory, controls and results

V1 items 3, 4 and 5 use words that no document defines: "memory", "permitted inputs", "base forecast" and "the same calculated results".

#### Q11. What does "memory" mean in V1?

**What disagrees.** The V1 sheet defines memory as assumptions: defaults, founder overrides, effective dates, reasons, authors and version history. The Month-1 plan builds a decision journal: decision, context, options, rationale, review trigger. The investor Narrative's second riskiest bet is that decision memory keeps customers. The brand line is "Your Company's Financial Memory".

**Why it matters.** As written, V1 builds one thing while the investor story tests another. Retention cannot be measured on a feature that is not there.

- A. Assumption memory only, exactly as the V1 sheet says. The decision journal comes after V1.
- B. Both in V1: assumption memory and a full decision journal.
- C. Assumption memory, where every save needs a short reason and appears in a simple "Decisions" history. A light journal with almost no extra build.
- D. The decision journal only.

**Recommended:** C. V1 already requires a reason and an author on every change. Showing them as a history gives the Narrative something to measure.

**Owner's answer:** C. In V1, memory means versioned assumptions, where every save needs a short reason and shows up in a simple "Decisions" history.

- Each assumption has a default. Every founder override records who changed it, when, why, the old and new values, and which scenario it affected. Old versions are kept.
- Dismissal reasons from the Needs review list (Q6) are written to the same history.
- Store each change as a structured event, so a later decision journal (decision, options, rationale, review trigger) and similar-case search over past decisions can be added without redoing the data.
- Not in V1: the full decision journal, similar-case search, and predictions versus actuals.

Note for me, not for the build: the pitch should describe V1 memory accurately and show the rest as roadmap.

#### Q12. Which inputs may a founder change?

**What disagrees.** The V1 sheet says founders "change the inputs they are allowed to change", but no list exists. Today there is one custom scenario with two growth sliders (±20%). Your rules fix several things a founder must never change: the 6-month window, the two burn definitions, full months only, Gross Burn and recurring expense.

**Why it matters.** The controls cannot be built without the list. Without a locked list, a founder could change a definition and get a runway that breaks your rules.

- A. Revenue growth and expense growth, plus confirming which accounts are bank accounts. Every definition is locked and shown as locked.
- B. As A, plus planned one-off items with dates: a hire, a raise, a large purchase. This needs a short formula spec from you first.
- C. As B, plus the forecast length and the look-back window.
- D. Today's two sliders only.

**Recommended:** A for V1, then B. A uses only formulas that already exist. A cash floor is left out because it belongs to Runway Rules v1.0.

**Owner's answer:** A, with fixed rules and one Custom scenario. The definitions are locked, and the only things a founder can change are inside the Custom scenario.

- Locked and shown as locked: the 6-month window, full calendar months only, the four burn definitions, Gross Burn, recurring expense and the forecast length. Every calculation records which version of these rules produced it, and every change is logged.
- Changeable, in the Custom scenario only: revenue growth, expense growth and the growth caps from Q9. Every change needs a reason.
- One exception: confirming which accounts are bank accounts. This corrects the data and changes Available Cash, so it stays. It is logged with the reason.
- No cash floor in V1. It belongs to the day-by-day method.
- First addition after V1: planned changes such as a hire or a one-off purchase. It needs a short formula spec from me, and a draft will be prepared for me to correct.
#### Q13. What is the "base forecast"?

**What disagrees.** The V1 sheet lets a founder save "to a scenario or explicitly to the base forecast". No document defines a base forecast. Today there are three standard scenarios and one custom one, and each save overwrites the last.

**Why it matters.** Saving to the base changes what the dashboard and the chat show by default. It has to be clear what it is and how to go back.

- A. One base forecast per company. It refreshes after every sync, using the defaults plus the founder's saved overrides. Scenarios are named copies with their own changes. Every save is a new version and nothing is overwritten.
- B. The base forecast is a snapshot that changes only when the founder presses "update".
- C. No base forecast. There are only scenarios, and the founder marks one as "main".
- D. Several base forecasts, for example one for the board and one internal.

**Recommended:** A.

**Owner's answer:** A, in this form. Three fixed scenarios and one Custom scenario.

- Base: calculated by the model from the company's own history (the Q9 method), refreshed after every sync. A founder cannot edit it. The dashboard cards and the chat always show it.
- Best: the most favorable growth rates from three windows (last 3 months, last 6 months, full history). That means the highest revenue growth and the lowest burn growth. Worst: the least favorable of the same three. Both use the same caps as Base.
- Custom: the founder can change the inputs listed in Q12. It is saved as a new version each time, with the inputs, reason, author and date. It appears only on the projected chart. It never changes the three fixed scenarios, any dashboard card or any chat answer.
- "Save to base forecast" from the V1 sheet is dropped from V1.
- The founder can change any permitted input in Custom and see the cash projection update. It lives on the dashboard chart for V1, labeled "Custom scenario, not your base forecast." A separate playground page can come in V1.5.
- The chat may explain a founder's Custom scenario when asked, and must label the answer "Custom scenario." It never uses Custom to answer questions about current numbers.
#### Q14. How do all screens get "the same calculated results"? (Technical)

**What disagrees.** The V1 sheet says the dashboard, forecasts, scenarios and chat use the same calculated results. Today they share the formulas, but each one recalculates when it is opened, and nothing is saved.

**Why it matters.** If data syncs between two page loads, the dashboard and the chat can show different numbers for the same thing. The chat also cannot point to the calculation its answer came from.

- A. Save every engine run. Recalculate after each sync and each saved assumption change. Every screen and the chat read the latest saved run.
- B. Recalculate once a night and save that.
- C. Keep recalculating on open, with a short-lived cache.
- D. Save a run only when the founder saves a forecast.

**Recommended:** A. Tushar may want to weigh in.

**Owner's answer:** A. Save every engine run. Recalculate after each sync and after each saved Custom scenario. Every screen and the chat read the latest saved run.

- A run is a snapshot with an ID, a timestamp, the data version, the rules version and the assumptions that produced it. Runs are never overwritten.
- Custom scenario runs are labeled custom and can never feed the dashboard cards.
- The chat cites the run its answer came from.
- Tushar's review is skipped for V1.
### D. Integrations

No connector code exists yet. These three choices shape it.

#### Q15. How does a founder connect Stripe? (Technical)

**What disagrees.** The Technical Assessment lists two ways: a sign-in button, or a read-only key. Month-1 plan task 1.8 leaves the choice open.

**Why it matters.** The choice decides the connect screen, what "reconnect" means, and whether we wait on an approval from Stripe before the first design partner can connect.

- A. A "Connect with Stripe" sign-in button from day one.
- B. A read-only key that the founder creates in Stripe and pastes in.
- C. A read-only key for the first design partners, then the sign-in button before public launch. The rest of the system does not see the difference.
- D. No live Stripe in V1. Keep the Stripe file upload.

**Recommended:** C. A key works today with no approval wait and cannot change anything in Stripe. The button is easier for non-technical founders, so it follows before launch.

**Owner's answer:** pasted read-only key for V1. The founder creates a restricted read-only key in Stripe and pastes it into StratiqAI. The sign-in button comes after V1, or earlier if you estimate it is quick.

- The app shows exactly which read-only permissions to tick. The founder can revoke the key in Stripe at any time.
- Store the key encrypted. This is on the housekeeping list.
- The rest of the system must not depend on how the key arrived, so the button can be added later without other changes.
- QuickBooks always uses a sign-in approval, and Intuit may need to review the app before real customers can connect. Please start that application early.
#### Q16. How often do we sync, and how far back do we load? (Technical)

**What disagrees.** The V1 sheet asks for "historical ingestion" and "automatic refresh" but gives no numbers. The Month-1 plan gives none either.

**Why it matters.** The history decides whether runway works on day one, since it needs 6 full months. The frequency decides what "data as of" means in the chat, and what it costs to run.

- A. First load: 24 months, or everything if the company is younger. Then every hour, a full re-check every night, and a "refresh now" button.
- B. First load: 12 months. Then once a day.
- C. First load: everything. Then within minutes of every change.
- D. Manual refresh only.

**Recommended:** A.

**Owner's answer:** A, with a daily sync. First load is 24 months, or the company's full history if it is younger. After that the sync runs once every 24 hours, overnight, not every hour.

- The overnight run also does the full re-check from Q5.
- Keep a "Refresh now" button for a founder who has just fixed their books.
- Show "Last synced at" on the dashboard and in the chat. A failed sync is a High item in the Needs review list.
- Hourly sync can be added later if founders ask for it.
- QuickBooks meters production reads above a free allowance. This is fine at V1 scale, but please confirm current Intuit pricing before launch.
#### Q17. Currency, and the two India-based design partners (DL-010)

**What disagrees.** DL-010 says USD only, with the currency stored on every record. The code stores currency only on Stripe data. The V1 sheet covers QuickBooks and Stripe and asks that currency is preserved. DL-010 also records that 2 of the 3 signed LOIs are India-based and use Razorpay, not QuickBooks or Stripe.

**Why it matters.** As defined, V1 can onboard only one of the three signed partners. That bears directly on the $45K ARR test due 31 March 2027.

- A. V1 stays USD, QuickBooks and Stripe. Currency is stored on every record from the start. The India partners come after V1, and partners on QuickBooks and Stripe are recruited for the test.
- B. As A, and non-USD amounts are shown in their own currency with no conversion.
- C. Add a Razorpay connector to V1.
- D. Onboard the India partners on V1 through file upload.

**Recommended:** A. C and D both widen V1 and delay it. Please confirm how many of the other prospects use QuickBooks and Stripe.

**Owner's answer:** A. V1 stays USD, with QuickBooks and Stripe only. Currency is stored on every record from the start.

- If a company has non-USD records, they are stored with their currency, left out of the calculations and flagged as a Medium item in the Needs review list. Numbers never change silently.
- The India-based design partners come after V1. Partners on QuickBooks and Stripe are recruited for the ARR test.
### E. Test data

The engine is "verified" only if the test companies have agreed right answers. Today they do not.

#### Q18. Northstar's oddities: bugs, or deliberate tests?

**What disagrees.** The Northstar sample company has nine oddities, and nothing says which are intended. Its README says failed payments are excluded, yet its books count one. Its workbook says the $500 refund appears in both Stripe and the bank, while your No-QBO spec says to fix that double count.

**Why it matters.** Without a ruling on each, a failing test cannot be told from a deliberate trap, so no result can be trusted.

| # | What we found | Proposed ruling |
|---|---|---|
| 1 | A failed $3,500 vendor payment is counted as a July expense | Bug. Remove it. Expected cash becomes −$225,816 instead of −$229,316 |
| 2 | The $500 April refund leaves cash twice | Bug. Remove the extra bank row |
| 3 | Apple $8,200 and SaaS North $12,000 are paid from both banks and both expensed | Keep, as the test for rule 8 |
| 4 | Cooley ($18,000 + $9,000) and Vantage ($5,400 + $3,150) look similar | You tell us: duplicates or separate bills? |
| 5 | A $25,000 transfer arrives in Chase with no matching transfer out | Bug. Add the other side or remove it |
| 6 | About 60 amounts in the QuickBooks Transaction Detail are corrupted | Bug. Regenerate the file |
| 7 | Cash goes below zero from March 2026 | Keep, as the "out of cash" test, and add a healthy company (Q19) |
| 8 | A $14,400 annual plan is booked in one month | Keep, as the test for rule 11 (Q10) |
| 9 | Every Stripe payment is marked test mode | Fine for test data. Live companies will ignore test-mode records |

- A. Accept the proposed rulings in the table.
- B. Treat everything as deliberate, and write down the expected results as they are.
- C. Treat everything as a bug and fix it all.
- D. Retire Northstar and rely only on the new test company in Q19.

**Recommended:** A. Please also answer row 4.

**Owner's answer:** A, with two additions. Accept the proposed rulings in the table.

- Bugs to fix: row 1 (remove the failed $3,500 payment, so expected cash becomes -$225,816), row 2 (remove the extra $500 bank row), row 5 (add the matching side of the $25,000 transfer), row 6 (regenerate the corrupted file).
- Kept on purpose: row 3 (the test of rule 8), row 7 (the out-of-cash test), row 8 (a known accounting error, kept to test the Q10 warning).
- Row 4: Cooley and Vantage are separate real bills, not duplicates. The amounts differ, so the Q6 look-alike rule does not flag them.
- Row 9: test-mode records are fine for test data. Live companies ignore test-mode records. Add a company-level "test company" setting that includes test-mode data, which the Q19 sandbox needs.
#### Q19. A test company that matches V1

**What disagrees.** V1 pairs live QuickBooks with live Stripe, but no sample company does. Craig's is QuickBooks only, with 4 full months. Northstar is made of look-alike export files with no record IDs, no edit history, no balance sheet and only US dollars.

**Why it matters.** Edits, deletions, doubles and reconnecting are half of V1 item 2. None of them can be tested on the data in Drive.

- A. Build one: a QuickBooks sandbox company connected to a Stripe test account. It has healthy cash, 24 months of history, and edits and deletions over time. A script can rebuild it.
- B. Fix Northstar's files only.
- C. Use a design partner's real data, with their permission.
- D. A, and also keep Craig's and the fixed Northstar files as tests for the upload path.

**Recommended:** D. It needs an Intuit developer account and a Stripe account. Tell us whether to use yours or open new ones.

**Owner's answer:** D. Build a practice company: a QuickBooks sandbox company connected to a separate Stripe test account, filled by a script with 24 months of history. Keep Craig's and the fixed Northstar files as tests for the upload path.

- The practice company should include: upgrades, downgrades and churn (Q2); a loan payment, an owner distribution and an internal transfer (Q7); a duplicate-looking pair (Q6); a refund and a failed payment; one annual plan booked correctly and one booked wrongly (Q10); a few non-USD records (Q17); matching reference numbers between Stripe and QuickBooks; edits and deletions over time; and healthy cash.
- Accounts are opened under a dedicated company email that I control. Do not use my real QuickBooks login. The Stripe test account is separate from StratiqAI's own billing account. Do not touch my real QuickBooks or Stripe accounts.
- Setup checklist: (1) Create the Intuit developer account at developer.intuit.com with the dedicated company email. (2) Create the app and use the sandbox company. (3) Create the separate Stripe account in test mode with a company email, and a restricted read-only key. (4) Keep all keys in a secrets store and a password manager, never in code or chat. (5) Write the script that fills both systems and rebuilds them on demand. (6) Give the QuickBooks and Stripe records shared reference numbers. (7) Mark the practice company as a test company.
- Expected numbers (cash, MRR, burn, runway, growth): I review and sign off. A draft workbook will be prepared for me to check. Tests must pass against that answer key, not against the code being tested.
### F. Product, accounts and legal

#### Q20. Which screens ship with V1?

**What disagrees.** Two front ends exist. The POC's screens are wired to the backend and built around file upload. The new Nova design has 10 screens, runs on demo numbers and is not wired to anything. Nova shows things beyond V1: a 13-week forecast, receivables and payables, alerts, a decision journal, voice, and extra metrics such as NRR, burn multiple and CAC payback.

**Why it matters.** Shipping Nova as it stands would show numbers the engine does not calculate and your rules do not define. Shipping the POC screens leaves the new design unused.

- A. Nova is the V1 front end, cut down to what the V1 engine produces. Other screens are hidden.
- B. Nova, with the beyond-V1 screens visible but marked "coming soon".
- C. The POC front end for V1, and Nova afterwards.
- D. Both: the POC screens for design partners and Nova for demos.

**Recommended:** A. Any metric without an approved formula stays hidden until you approve one.

**Owner's answer:** C. The POC screens ship in V1. Nova voice comes in V1.5. The live demo's screens stay as they are. I only want live connections behind them, plus one new screen and one email.

- Dashboard stays as is. Founders pick the metrics they want to see, with charts and insights on the right, and charts over time below.
- AI CFO chat stays, answering from the saved calculation (Q14).
- Feedback button stays, so founders can screenshot a problem and send it to me.
- New: an Action required screen, sorted by priority (see Q6).
- New: a daily email alert for new High and Medium items (see Q6).
- Live QuickBooks and Stripe connections replace the file uploads. The upload path stays for test companies like Craig's and Northstar.
- Not in V1 (V1.5): Nova, the voice guide, and the redesigned screens.
#### Q21. One sentence for the customer, one for the pitch (Hard rule 16)

**What disagrees.** Five descriptions are in use. Rule 16: the non-finance-fluent, seed-stage B2B SaaS founder. The Narrative: founders already paying a fractional CFO. The brand guidelines: Seed to Series B, with "Your Company's Financial Memory. Always On." The brand README: an "AI-powered financial operating system". The Nova design: "Your CFO messages you first."

**Why it matters.** The product copy, the chat's tone, the onboarding questions and the design partners we recruit all follow from this sentence.

- A. Rule 16 everywhere, with "Your Company's Financial Memory. Always On." as the pitch line.
- B. Rule 16 everywhere. The pitch line is written with the new brand, and the Narrative is brought in line.
- C. The Narrative's customer becomes primary, and rule 16 is updated.
- D. Two tiers: rule 16 for the product, and the Narrative's buyer for sales outreach.

**Recommended:** B.

**Owner's answer:** B. One customer line and one pitch line everywhere. V1 is monitoring plus a light decision memory. Please follow this for every screen, chat answer, and piece of text in V1.

- Customer line (everywhere): companies with CFO-level complexity and no full-time finance leader. The old "Seed-to-Series B" wording is retired.
- Pitch line (one line, used everywhere): continuous AI finance that remembers the why behind every decision.
- Internal only, for us to understand short term versus long term. The pitch line above is the long-term vision. The "why" means the assumptions and reasoning behind each decision and model. It builds up as founders keep using the platform, which makes it hard for anyone else to copy or replace.
- V1 scope: cash monitoring and calculation. Continuous AI finance, meaning data refreshes or updates every 24 hours, overnight (Q16). A light decision memory (versioned assumptions and the Decisions history, Q11). The AI CFO chat, grounded in the real numbers. Complete auditability of every output. Proactive alerts by email every morning if anything changes (Q6).
- Later: refresh moves toward real time as we scale. The full decision journal, similar-case search and predictions versus actuals come after V1. Please do not make the screens or chat promise more than V1 delivers.
- Auditable by design. Every output must trace back to its source data, the financial model and rules version, the metric definition (the metric source map, Q1), and the calculation. The saved engine run (Q14) is what makes this possible. If a number cannot be traced, it does not ship.
- SOC 2 readiness. We plan to certify in the next few months, so please design for it from day one. Checklist below.
- SOC 2 checklist 1. Access: every person and tool gets only the access it needs. Two-step sign-in on all accounts. Customer data is kept separate per company.
- SOC 2 checklist 2. Secrets: Stripe keys and QuickBooks tokens are stored encrypted and never appear in code, logs, chat or screenshots.
- SOC 2 checklist 3. Encryption: all data encrypted in transit and at rest, including backups.
- SOC 2 checklist 4. Audit log: record who did what and when (sign-ins, connections, dismissals, assumption changes, engine runs). Entries can be added but never edited or deleted.
- SOC 2 checklist 5. Change control: all code changes go through review and version history. Test and live are separate. No testing on a real customer's data.
- SOC 2 checklist 6. Monitoring and backups: alerts when a sync or job fails. Daily backups, and a restore test at least once so we know it works.
- SOC 2 checklist 7. Data lifecycle: a written rule for how long data is kept, and a way to delete a customer's data when they ask.
- SOC 2 checklist 8. Vendors: keep a simple list of every outside service that touches customer data (QuickBooks, Stripe, hosting, the AI provider, email) and what it receives.
- SOC 2 checklist 9. Incident plan: a one-page plan for what we do if something goes wrong, and who is told.
- Please add anything that is missing from this checklist, and tell me what it adds to the timeline.
#### Q22. Accounts and hosting: who holds the keys?

**What disagrees.** Four copies of the POC run on Vercel (dev and staging, app and admin), in an account we could not identify. Sign-in runs on Auth0. The code deploys the backend to AWS on ECS, while the Architecture PDF says EC2. The production addresses do not exist yet. The Month-1 plan lists the handover of the repo and credentials as a Week 1 task, still not started.

**Why it matters.** Nothing can be deployed and no sandbox can be connected until StratiqAI owns these accounts. If Designli still owns any of them, V1 depends on a company whose engagement has ended.

- A. Move everything into StratiqAI-owned accounts now: GitHub, Vercel, AWS, Auth0, plus the Intuit and Stripe accounts from Q19. Keep ECS. Give the build team access.
- B. Leave the accounts where they are and only grant access.
- C. Start clean with new accounts and a fresh deployment, and retire the old ones.
- D. Decide after V1.

**Recommended:** A. Please also tell us who owns each account today.

**Owner's answer:** A. Nothing to fix. Every account (AWS, Vercel, Auth0, GitHub, Framer and the domain) was created by me and belongs to the company. They all log in with the company's Google Workspace address (the info@ address), not a personal account. So there is no Designli-owned or unknown-owner account to worry about.

- Keep the backend on AWS ECS, as the code already does. The Architecture PDF that says EC2 is simply wrong and gets re-labelled (see the housekeeping list).
- Please tell me exactly which accounts you can reach today and what you can do in each. I will add you as your own user in each account with the access you need, instead of sharing the company login. This way every change is traceable to a person and I can remove access cleanly.
- The Intuit developer account and the Stripe test account are covered in Q19.
- QuickBooks production approval. Before a real customer can connect their QuickBooks, Intuit must approve the app. Until then the app works only with test companies from the sandbox. Please start this early, because approval can take from a couple of weeks to a couple of months.
- What you need to do: set up the app in the company's Intuit developer account (using your own user, see above). Add the redirect addresses and the production web address. Complete the technical parts of Intuit's app assessment questionnaire, which covers what the app reads and how data is protected (the SOC 2 checklist in Q21 helps here). Test the connection with the sandbox first, then request production keys.
- What I can do to help: I own the company's Intuit developer account, so I will submit the questionnaire and answer the company and legal parts. I can also provide the company's legal details and contact information, the privacy policy and terms of use web addresses (I will confirm these exist), and a short description of what the app does. Tell me what you need and when, and I will get it to you.
#### Q23. The Designli contract and who owns the code

**What disagrees.** The contract in Drive (MSA and Work Order, 8 Jul 2026) is signed by Designli only. Its clause assigning the work to StratiqAI takes effect on your signature. It covers one month from July 2026, and nothing in the folder covers the work from December 2025 to July 2026. One clause says "3 Month agreement" against a 1-month term. It also bars hiring Designli staff for 3 years.

**Why it matters.** Until it is signed, ownership of the code V1 is built on is unclear. Investors check this, and funding is planned for this month.

- A. Countersign now, and get a short written assignment from Designli covering all work since December 2025.
- B. Countersign only.
- C. Leave the old contract and sign one new assignment covering everything.
- D. Leave it as it is.

**Recommended:** A, after your lawyer has read it. This is a flag from the documents, not legal advice. If a signed copy exists elsewhere, adding it to Drive settles this.

**Owner's answer:** Done. The Designli agreement has been countersigned, so there is nothing for you to do on this. The copy in Drive is not the final signed version, so please do not rely on it, and you can drop it from the audit. The legal side stays with me.

### Housekeeping we will do unless you object

These follow from decisions you have already made, so they need no choice. Tell us if any is wrong.

- Update the QBO Financial Logic doc so its Net Burn wording matches your two-burn rule of 25 Aug.
- Re-label the Architecture PDF. The 13-week forecast, Risk Radar, LangChain and Gemini are not built. Sign-in is built.
- Stop using the diagram linked from the Technical Assessment. It belongs to another project.
- Treat a blank "Split" in QuickBooks as a multi-line transaction, not a one-sided transfer.
- Add a data check that each account's amounts add up to its total. Today's check misses the 60 corrupted amounts.
- Store test or live mode, and paid or failed status, on every Stripe record.
- Encrypt the stored connection keys. Today the field is plain text.
- Re-export Craig's reports on a single day. One report is dated 3 days later than the rest.
- Add the Chase file to the sample data README. Do you have the "Native_Templates_Provided" folder it mentions? It is not in Drive.
- Replace the Month-1 Build Plan with the V1 Build Plan, once you approve it below.

**Owner's response:** approved, with these changes. Do all of the items above, with the changes below.

- Net Burn wording. The QuickBooks logic doc is not wrong, and these are not three definitions of one metric. They are different metrics that each need their own name and definition. Gross Burn, Cash Burn, Operating Net Burn and Net Cash Burn (Q7) are each calculated as already defined. Please update the doc so each one is labeled with its own name and nothing is just called "Net Burn."
- Architecture PDF and diagram. The Technical Assessment was prepared by Designli, and I no longer use it. Please re-label it as historical, not current. Do not use its diagram (page 30, and the link on page 29), because its modules, jobs and database tables belong to another product. You are free to create your own architecture diagram from what we have decided in this document, and I will update it elsewhere. Pages 24 to 29 also need updating (EC2 versus ECS, AI wording, items not in V1, and the SOC 2 gaps).
- Native_Templates_Provided folder. It is now in the Google Drive folder. Please add the Chase file to the sample data README.
- Craig's reports. These are the default sample data that QuickBooks Online provides, not a real company. All the reports should be exported on the same day, with the same date range, so the dates line up. If you can pull them yourself from a sandbox company once the connection works, that is better. Tell me which you prefer, and if you need me to export them, I will do it in one sitting. The answer key (Q19) will be built from this same-day set.
- Everything else on the list is approved as written.
### V1 scope table: what to add and change

This is the V1 scope table from the Build Plan, with the changes from my answers above. First the rows that must be corrected, then the rows that are missing.

| Row | What it should say | Decided in |
|---|---|---|
| **CORRECT THESE ROWS** |  |  |
| Founder assumption controls | Replace "save either to a scenario or explicitly to the base forecast" with this. The founder can change any permitted input in a Custom scenario and see the cash projection update. It lives on the dashboard chart, labeled "Custom scenario, not your base forecast." Custom is saved with versions, reasons and dates. It never changes the dashboard cards, the Base, Best and Worst scenarios, the Action required list, the alerts or the chat answers about current numbers. | Q12, Q13 |
| Canonical financial schema | Add: a raw layer (exactly what the source sent) and a canonical layer (normalized). Add the metric source map, one table per metric with definition, source system, exact field, edge cases and test. Currency is stored on every record. | Q1, Q17 |
| Live QBO and Stripe integrations | Add: first load of 24 months or full history. Automatic refresh every 24 hours overnight, which doubles as a full re-check, plus a Refresh now button. Stripe connects with a pasted restricted read-only key in V1. A test company setting controls whether test-mode data is included. | Q15, Q16, Q18 |
| Deterministic financial engine | Add: every engine run is saved as a snapshot with its ID, timestamp, data version, rules version and assumptions. Every screen and the chat read the latest saved run. Base is model-driven. Best and Worst are fixed by rule. Burn and runway use the four fixed burn names. | Q3, Q7, Q13, Q14 |
| Basic financial memory | Add: a Decisions history that logs decisions, assumption changes and dismissals with who, when and why. It is the base for the later decision journal and similar-case search. | Q11 |
| Grounded CFO chat | Add: it reads only the latest saved run. It may explain a Custom scenario when asked, and labels that answer "Custom scenario." | Q13, Q14 |
| **ADD THESE ROWS** |  |  |
| Dashboard and feedback button | The existing POC screens stay: founder-selectable metrics, charts with insights, charts over time. The screenshot feedback button stays. Nova voice and redesigned screens move to V1.5. | Q20 |
| Data checks and Action required screen | Checks for possible duplicates, revenue mismatch, non-USD records, uncategorized transactions and broken connections. Items shown on an Action required screen, sorted by priority, tagged High, Medium or Low by fixed rules. Dismissals are logged with a reason. | Q6, Q17 |
| Daily email alert | One email each morning, after the nightly refresh, for new High and Medium items only. No repeats. Email only. Fixed rules, no AI. | Q6 |
| Auditability | Every output traces back to its source data, the model and rules version, the metric definition and the calculation. If a number cannot be traced, it does not ship. | Q21 |
| SOC 2 readiness | The 9-item checklist in Q21: access, secrets, encryption, audit log, change control, monitoring and backups, data lifecycle, vendors, incident plan. | Q21 |
| Test plan | QuickBooks sandbox and a separate Stripe test account. Craig's and Northstar stay for the upload path. Tests are checked against an answer key that I review and sign off. | Q18, Q19 |

### Answer sheet

Write A, B, C or D in "Your answer", or R to accept the recommendation. Use "Notes" for anything else.

| Q | Topic | Recommended | Your answer | Notes |
|---|---|---|---|---|
| 1 | Which data may feed a number (rule 12) | B | B+ | Rule 12 replaced by metric source map |
| 2 | MRR from subscriptions or invoices (rule 12) | C | C | Invoice-based MRR, with 3 rules |
| 3 | Runway method | B | B+ | Projected runway is the headline; backtest first |
| 4 | Live connection vs upload (rule 15) | B | B | Plus 2 rules |
| 5 | QuickBooks data source (rule 13) | C | C | Subject to sandbox test |
| 6 | Two meanings of duplicate (rule 8) | B | B | 7-day default; Action required screen; daily email |
| 7 | Burn names (rules 3, 9) | A | A | Four fixed burn names |
| 8 | Forecast length | A | A | 24 months monthly; 13-week view after V1 |
| 9 | Growth rate | A | A | Caps 20% (months 1 to 12), 10% (13 to 24) |
| 10 | Revenue warning and annual plans (rule 11) | B | B | Warning names the likely cause |
| 11 | Meaning of memory | C | C | Versioned assumptions plus Decisions history |
| 12 | Inputs a founder may change | A, then B | A+ | Locked rules; changes in Custom scenario only |
| 13 | Base forecast | A | A+ | Base model-driven; Best, Worst fixed; Custom chart-only |
| 14 | Same results on every screen | A | A | Every engine run saved |
| 15 | Stripe connection | C | B | Read-only key for V1; button later |
| 16 | Sync timing and history | A | A+ | Sync every 24 hours, not hourly |
| 17 | Currency and India partners | A | A | Non-USD records flagged |
| 18 | Northstar oddities (and row 4) | A | A+ | Row 4 separate bills; test company setting |
| 19 | Test company | D | D | Accounts under company login |
| 20 | Screens for V1 | A | C | POC screens in V1; Nova voice in V1.5 |
| 21 | Customer and pitch sentence (rule 16) | B | B | One customer and pitch line; V1 is monitoring plus light memory; SOC 2 checklist |
| 22 | Accounts and hosting | A | A | All accounts company-owned |
| 23 | Designli contract | A | Done | Countersigned |

Final sign-off. Do you approve the V1 Build Plan as the working plan in place of the Month-1 Build Plan? Yes, yes with changes, or no:
