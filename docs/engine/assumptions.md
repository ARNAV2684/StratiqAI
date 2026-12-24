# Assumptions and decisions: the model

Back to the [engine index](README.md) · the rules: [rules.md](rules.md) (section 11, the forecast) · the saved-run contract: [saved-run-contract.md](saved-run-contract.md)

Written 30 Nov 2026 for S10.4.3, on Arnav's "Yes, go chunk A". **This page is a design. Nothing on it is built yet.** S10's Wave 2 chunks (B, C, D) build the backend from it, and its Wave 3 chunks (E, F, G) build the screens, which Arnav directs. Where building it means changing a page or a file that exists today, this page doesn't change it: the change is listed under [Open points for Wave 2](#open-points-for-wave-2).

## In plain words

A founder can try a **what-if** on the scenarios page (Nova's Decision Lab). They can change how fast revenue grows, how fast costs grow, the two growth caps, and add hires. The chart redraws at once, and nothing is saved: that's a **trial run**. An entry outside the limits isn't worked out: its field says what to enter, and no answer shows until it's fixed (24 Dec 2026).

If they like it, they **save it with a reason** ("Hiring two engineers in March if the seed closes"). That makes a new **version** of the company's what-if choices, and the save is written into the company's **decisions history**, with who saved it, when and why. With it we keep **Nova's prediction**: the month the money would run out under that what-if, and under Base, on the day it was saved. S12 later compares that with what really happened.

Two things are never true:

- **A what-if never changes a real number.** Base, Best, Worst, every card, the morning email and Nova's answers about today's numbers stay exactly as they are. The what-if shows on the scenarios chart only.
- **Nothing is ever overwritten.** A saved version and a history entry are never changed or deleted. A new save makes a new version; the old ones stay.

Arnav's choices (30 Nov 2026, multiple choice):

| Question                                          | Arnav's answer                           | What it means here                                                                                                                                                  |
| ------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who may save a what-if                            | "Owner and admins (Recommended)"         | The owner and admins can save, and since 23 Dec 2026 the Advisor (CFO) (Arnav: "Yes, CFO can save"). Members and view-only people can try a what-if but not save it |
| What a saved what-if does when new numbers arrive | "Redraw on new numbers (Recommended)"    | The latest saved choices are applied to every new run, so the saved line stays current. Nova's prediction from the save day is kept as it was                       |
| How far back the history shows                    | "Everything, 20 at a time (Recommended)" | All entries, newest first, 20 per page, with "show more"                                                                                                            |

## What a founder may change, and what they may not (S10.1.3, S10.6.4)

The server accepts **only** the inputs below, and a bank-account confirmation. Anything else is refused with a plain message, and the refusal is written to the audit log.

| Input               | What it is                                                                                                                 | Its default (before any change) | Allowed values (Arnav, 2 Dec)                                                                                                                                                                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Revenue growth**  | Monthly growth of money coming in                                                                                          | Follows Base's revenue rate     | −50% to +50% a month, or "follow Base"                                                                                                                                                                                                 |
| **Expense growth**  | Monthly growth of money going out                                                                                          | Follows Base's cost rate        | −50% to +50% a month, or "follow Base"                                                                                                                                                                                                 |
| **First-year cap**  | The largest monthly growth used in forecast months 1–12, both ways                                                         | 20% (OQ9)                       | 0% to 50%                                                                                                                                                                                                                              |
| **Second-year cap** | The same for months 13–24                                                                                                  | 10% (OQ9)                       | 0% to 50%                                                                                                                                                                                                                              |
| **Hires**           | Hire lines: how many people, the monthly cost of each, the start month (L19; the engine's `HireLine`, rules.md section 19) | None                            | Up to 5 hire lines; 1–50 people a line; $0 to $100,000 a month each; any start month (one before the forecast counts from month 1 and is marked, Arnav's "Count it from next month"; one after month 24 changes nothing and is marked) |

- **"Follow Base"** is how a growth input stays a default. An input the founder didn't touch keeps following Base's rate, so when new numbers move Base, it moves too. An input the founder set stays at their number. This is the "default vs founder change" of S10.1.1, input by input.
- **Rates are stored in ppm** (rules.md section 1): 8% a month is 80,000. Money in cents. The screen may step in 0.1%.
- **The allowed values are Arnav's decision** (2 Dec 2026, when he directed the editor in Wave 3: "Keep these limits (Recommended)"). Until then they were the design's proposal (lesson E04). The engine itself only refuses what can't be worked out (people under 1, a cost below zero, a rate that isn't whole ppm, a start month that isn't `YYYY-MM`); the tighter limits are the server's (S10.1.3).
- **A hire line's cost is never grown or capped** (rules.md section 19): it is added to the month's net burn on top of the growing costs, from its start month on.

**Not allowed in V1:** a cash floor (OQ12: there is none), "make this my Base", changing Best or Worst, changing any past month, and changing any number read from the books. The one correction a founder may make to the data is **confirming a bank account** (owner's Q12, the bank-account notice), which is recorded as a decision (below), not as a what-if.

**Who may do what:**

|                                   | Owner | Admin | Member | View-only | StratiqAI staff                                 |
| --------------------------------- | ----- | ----- | ------ | --------- | ----------------------------------------------- |
| Try a what-if (trial run)         | Yes   | Yes   | Yes    | Yes       | Only with an open break-glass access, read-only |
| Save a what-if                    | Yes   | Yes   | No     | No        | No                                              |
| Confirm a bank account            | Yes   | Yes   | No     | No        | No                                              |
| Read the versions and the history | Yes   | Yes   | Yes    | Yes       | Only with an open break-glass access            |

The server checks the role before saving, and the database checks it again (below), so no code path can skip it.

## Trying is free: the trial run (S10.2.1)

While the founder drags a slider, the screen asks the server for a trial run. The server:

1. takes the company's **latest successful saved run** (the one every screen reads);
2. reads from it the figures the forecast starts from: the complete months' Income, Gross Burn, Cash Revenue, Cash Burn and financing outflows, Available Cash and the as-of date (all already saved by every run);
3. runs the engine's Custom forecast **in memory** with the founder's inputs: `computeCustomForecast` in `@stratiq/engine` (rules.md section 11, "Custom (trial run)", and section 19, hires; built in S8 chunk F);
4. returns only the Custom line: the 24 months, its projected runway, lowest balance and cash-flow-positive month, and which months were capped.

Nothing is written. A trial run is not a decision, so it is not in the history or the audit log.

- **Why on the server:** screens never import the engine (the import walls, rule 6). The engine stays the only place a number is worked out, and a trial run on a run's figures gives exactly the line a full run with the same inputs would save (a test checks it, chunk C).
- **Fast enough for a slider:** one scenario over 24 months is microseconds of work; the server keeps the run's starting figures in memory by run ID. The screen sends at most one request at a time and drops answers that arrive out of order. Target: under 50 ms on the server.
- **Base, Best and Worst are never re-run** by a trial. The trial reads the saved run and returns a Custom line beside it.

## Saving with a reason (S10.2.2, S10.6.3)

When an owner or admin presses save:

1. **The reason is required.** 3 to 500 characters, plain text (Arnav, 2 Dec 2026: "3 to 500 characters (Recommended)").
2. The server checks the inputs against the list above and the person's role.
3. It runs the **full engine on today's data** (the same load as any run), plus the Custom line from the new choices. Base, Best, Worst and the cards come out exactly as the last run's, because they never read the what-if; the run is labelled `custom_saved`.
4. In **one transaction**, the database saves:
   - the new **version** (`assumption_sets`), numbered one above the last;
   - the **run** and its results, the Custom line among them (as `save_engine_run` does today);
   - the **history entry** (`decision_events`, kind `assumptions_saved`) with the reason, the version, the run, and **Nova's prediction**, copied from that run: the Custom projected runway (its month, or "more than 24 months", or "out of cash now"), the lowest balance and its month, and the same for Base, with the as-of date.
5. If two people save at the same moment, the second save finds its version number taken. The server tries once more; if it fails again it says "someone just saved a change, reload to see it", and nothing half-saved is left behind.

_Built in chunk D (30 Nov): `save_custom_change` (migration `20261130154613`, in the cloud since 30 Nov) and `saveWhatIf` in `packages/jobs/src/engine/save-what-if.ts`. Two saves of one company wait for each other, and a taken version is refused with code `40001` (not the 23505/23514 first planned, so a real check failure is never retried as a clash). Nova's prediction is read by the database from the run, never sent by the server. The server also refuses a save that changes nothing since the version in use (Arnav, 2 Dec 2026: "Refuse it, say nothing changed (Recommended)"; the screen shows "Nothing has changed since version N.")._

**Nova's prediction is frozen.** Later runs redraw the saved line on new numbers (Arnav's choice), but the history entry keeps what Nova predicted on the save day. S12.8.2 fills in "what happened" from later runs in its own records; this entry is never changed.

## Versions: never changed, never lost (S10.1.1)

- A company starts with **no saved version**. Then Custom starts from Base's two rates, the standard caps and no hires, and runs carry the assumptions version `L13-L14`, as today.
- The first save is **version 1**, the next version 2, and so on, per company. A version is never changed or deleted; only removing the whole company removes them.
- **The latest version is the one in use.** It takes effect when it is saved (its `effective_at`); every run started after that uses it.
- **Every run says which version it used.** `engine_runs.assumptions_version` becomes `L13-L14+custom.v3` (version 3), or stays `L13-L14` with no saved version. It fits the column's 40 characters.
- **Comparing two versions** (S10.3.3) shows their choices side by side, the reason for each, and Nova's prediction from each save day. The screen can also show each one as a trial run on today's numbers.

## How Custom stays chart-only (S10.3.4, S10.5.1, S10.6.6)

Custom must never change a card, Base, Best, Worst, the email or an answer about today's numbers. Each layer has its own guard, and each guard has a test:

| Layer               | The guard                                                                                                                                                                                       | The test (chunk)                                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Engine**          | The founder's inputs reach only the Custom branch of the forecast. Base, Best and Worst are worked out before it, from the books alone                                                          | For made-up companies and made-up what-ifs, with and without hires: every result that isn't Custom is identical to a run with no saved version (C) |
| **Saved results**   | The Custom line is saved under its own scenario, `custom`, and only for the forecast's own results (the forecast months, projected runway, lowest balance, cash-flow-positive month, the rates) | The database refuses a `custom` row for any other result (B)                                                                                       |
| **Reads**           | Every read for cards, today's numbers, Base, Best and Worst leaves `custom` out. Only one read, `customSeries`, returns it                                                                      | The read API's tests (D)                                                                                                                           |
| **The latest run**  | A `custom_saved` run reads the same fresh data as any other run, so when it becomes the latest run, the cards don't move                                                                        | Save a what-if, then compare every card with the run before (C, G)                                                                                 |
| **Screens**         | Only the scenarios chart shows Custom, under the line "Custom shows on this chart only"                                                                                                         | End to end: edit → trial → save → Home's cards unchanged (G)                                                                                       |
| **Nova**            | Nova talks about Custom only when asked about the what-if, and labels it as one (S11.2.5)                                                                                                       | S11's evals                                                                                                                                        |
| **Email and brief** | The morning email and brief never read `custom` (S12, S13)                                                                                                                                      | Their own tests                                                                                                                                    |

## The two records

Both are new tables, built in chunk B (database token, turn 2). Neither is ever updated or deleted (a trigger refuses it, as on `engine_runs`). Removing a company removes its rows. Column names are final in chunk B's migration; this is the shape.

### `assumption_sets`: each version of a company's what-if choices (S10.1.1)

| Column                | Meaning                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `id`                  | The version's ID                                                                                                      |
| `company_id`          | Whose it is                                                                                                           |
| `version`             | 1, 2, 3 … per company; unique with `company_id`                                                                       |
| `effective_at`        | When it was saved and took effect                                                                                     |
| `revenue_growth_ppm`  | The founder's revenue growth; empty = follow Base                                                                     |
| `cost_growth_ppm`     | The founder's expense growth; empty = follow Base                                                                     |
| `cap_first_year_ppm`  | Empty = the standard 20%                                                                                              |
| `cap_second_year_ppm` | Empty = the standard 10%                                                                                              |
| `hires`               | The hire lines: people, monthly cost each (cents), start month; empty list = none. Checked against the allowed values |
| `reason`              | Why, in the founder's words (required)                                                                                |
| `created_by`          | Who saved it (their login)                                                                                            |

### `decision_events`: the company's decisions history (S10.1.2)

| Column              | Meaning                                                                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                | The entry's ID                                                                                                                                                         |
| `company_id`        | Whose it is                                                                                                                                                            |
| `occurred_at`       | When                                                                                                                                                                   |
| `kind`              | `assumptions_saved`, `item_dismissed` or `bank_account_confirmed`                                                                                                      |
| `actor_id`          | Who did it (their login); empty only for the system                                                                                                                    |
| `reason`            | Why. Required for `assumptions_saved` and `item_dismissed`; optional for a bank-account confirmation                                                                   |
| `assumption_set_id` | For `assumptions_saved`: the version it made                                                                                                                           |
| `engine_run_id`     | For `assumptions_saved`: the run made at the save                                                                                                                      |
| `subject_id`        | For `item_dismissed`: the action item (S13); for `bank_account_confirmed`: the QuickBooks account (`qb:account:…`)                                                     |
| `changes`           | For `assumptions_saved`: the names of the inputs that changed from the version before (for the timeline's "changed revenue growth, added 2 hires"); never their values |
| `prediction`        | For `assumptions_saved`: Nova's prediction, as above                                                                                                                   |
| `answer`            | For `bank_account_confirmed`: the founder's answer to "Is this a bank account?", yes or no (S13's [`bank_account_to_confirm`](checks.md#bank_account_to_confirm) item) |

- Each kind has its own rule on which columns it fills, checked by the database.
- **Dismissals come later.** S13.2.5 (Wave 4) writes `item_dismissed` rows when a founder dismisses an action item with a reason. The kind exists from chunk B, so S13 only adds rows.
- **The timeline** (S10.4.1) filters by kind: assumptions, dismissals, confirmations. A teammate who has left still shows as "a former teammate".

## Who reads and who writes

- **Reading:** members of the company read both tables (`private.can_read_company_data`, as for saved runs); StratiqAI staff only with an open break-glass access.
- **Writing:** only the server's own key, and only through two database functions:
  - `save_custom_change(...)`: the version, the run with its results and the history entry, all or nothing;
  - `record_decision(...)`: a dismissal or a bank-account confirmation.
    Each takes the person's login and checks again that they are an owner or admin of that company before writing anything. A signed-in person can never write these tables directly.
    _Since chunk B (30 Nov) the tables check this themselves on every insert, whoever writes: the person named must be an owner or admin (anyone in the company for a dismissal, until S13 settles it), and the same person as the server's `x-sq-actor`. The server's own key may only add and read._

## The audit log (S10.1.4)

Every new row in either table also writes an entry to the audit log (`audit_log`, S3.1.7), through the same row trigger the accounts tables use: who, what, which row, when, from where. The rows are written by the server's own key, so the server names the person in its `x-sq-actor` header, as its other writes for a signed-in person do; the entry then carries their login, not just "the server". As the audit log's own rule says, it never holds a reason, a rate or an amount: those stay in the two tables above, behind their read rules. A refused save (wrong role, or an input outside the list) writes an audit event too (`audit_event`), so attempts show up. Trial runs write nothing.

## The read API for decisions (S10.4.2)

A new folder, `packages/db/src/decisions`, typed and tested like the engine-run reads. Nova reads it in S11 (`get_assumptions`, `get_decisions`, `get_scenarios`) and S12 reads it for predictions.

| Read                                                  | Returns                                                                                |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `currentAssumptions(companyId)`                       | The version in use, or the defaults when none is saved                                 |
| `assumptionVersions(companyId, page)`                 | Every version, newest first                                                            |
| `assumptionVersion(companyId, version)`               | One version, for "compare two versions"                                                |
| `decisionEvents(companyId, { kinds, before, limit })` | The history, newest first, 20 at a time by default (Arnav: "Everything, 20 at a time") |
| `decisionEvent(companyId, id)`                        | One entry, with its version and prediction                                             |
| `customSeries(companyId, runId)`                      | The saved Custom line of a run, for the scenarios chart only                           |
| `predictions(companyId)`                              | The entries that carry a prediction, for S12.8.2                                       |

Every read names the company and runs with the caller's rights, so a member only ever reads their own company (as pgTAP `0017` proves for runs).

_Built in chunk D (30 Nov): `decisionReads(db)` in `@stratiq/db/decisions`. `decisionEvents` takes a cursor (the oldest entry shown) for the next page, and `predictions` the saved what-ifs with their prediction, newest first._

## Which block builds what

| Block                             | Chunk (wave) | Builds                                                                                                                              |
| --------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| S10.1.1, S10.1.2, S10.1.4         | B (Wave 2)   | The two tables, never changed; their pgTAP tests; the types; the audit trigger                                                      |
| S10.1.3, S10.6.4                  | C (Wave 2)   | The list of what may change, hires included; the role check                                                                         |
| S10.2.1                           | C (Wave 2)   | The two caps in the engine's Custom (its rates and hires came in S8 chunk F), the trial run, and the Custom rows in every saved run |
| S10.5.1, half of S10.6.6          | C (Wave 2)   | The chart-only tests, with and without hires                                                                                        |
| S10.2.2, S10.6.3                  | D (Wave 2)   | Save with a reason, and Nova's prediction                                                                                           |
| S10.4.2                           | D (Wave 2)   | The read API above                                                                                                                  |
| S10.3.1–S10.3.4, S10.6.1, S10.6.5 | E (Wave 3)   | The scenarios page, the Custom editor and its hire input (Arnav directs)                                                            |
| S10.3.3, S10.4.1                  | F (Wave 3)   | Save, versions, compare, the timeline (Arnav directs)                                                                               |
| S10.5.2, rest of S10.6.6          | G (Wave 3)   | End to end                                                                                                                          |

## Open points for Wave 2

Building this means changing things that exist today. None was changed in Wave 1 (S8 chunk F owns the engine and these pages until it merges). Each is for S10's Wave 2 chunks, unless it says otherwise.

1. **Saved results can't hold Custom yet.** `engine_results.scenario` accepts only Base, Best, Worst and none. Chunk B adds `custom` in a new migration (database token), limited to the forecast's results, and `result_sources` follows. _(Built in chunk B, 30 Nov: `engine_results_custom_forecast_only`, the list `CUSTOM_RESULT_METRICS` in `packages/db/src/decisions`, `forecast_hire_cost` included for chunk C.)_
2. **The run contract says the opposite.** [saved-run-contract.md](saved-run-contract.md) says "Custom is chart-only, never saved", and since S8 chunk F its facts table says the hire what-ifs are "Not saved". With Arnav's "Redraw on new numbers", the Custom line of the company's latest saved version is saved with every run and read only by the scenarios chart; a trial run is still never saved. The page changes with chunk B. The founder word list ([vocabulary.md](../design/vocabulary.md), "Custom") gives its source as "Trial run"; a saved what-if then comes from a saved run too, so that row changes with it (the word list's owner decides).
3. _(Done in chunk C, 30 Nov: `capFirstYearPpm` and `capSecondYearPpm` in `CustomInputs`; rules.md section 11 says so.)_ **The engine's Custom doesn't take the two caps yet.** Since S8 chunk F, `computeCustomForecast` (`packages/engine/src/forecast.ts`) takes Custom's revenue and cost rates (Base's when left out, which is this page's "follow Base") and the hire lines, and never touches Base, Best or Worst. Its months still use the standard caps (20%, then 10%). Chunk C adds the two caps as Custom inputs, and rules.md section 11's "Custom (trial run)" paragraph says so; no existing number changes, so the rules version stays.
4. _(Done in chunk C, 30 Nov: `computeCore(inputs, { asOf, custom })`, the run job's `savedWhatIf`, the `custom` rows with `forecast_hire_cost`, and `L13-L14+custom.v<n>`.)_ **The saved run doesn't hold Custom yet.** `computeCustomForecast` is a trial on its own: `computeCore` and the run job don't call it, and its result has no result rows. Chunk C has the run job call it with the company's current version, turn its months into `custom` rows (the same metrics as Base's forecast rows, plus each month's hire cost), and save the run's assumptions version as `L13-L14+custom.v<n>` instead of the fixed `ASSUMPTIONS_VERSION = 'L13-L14'` (`packages/jobs/src/engine/run.ts`).
5. **The Custom read sits outside the engine-run reads.** In Wave 2 `packages/db/src/engine-runs` belongs to S9, so `customSeries` lives in the new `packages/db/src/decisions` and the existing reads stay as they are (their `SCENARIO_NAMES` already leave Custom out).
6. _(Done in chunk C, 30 Nov: `custom` rows lead to their parents like `base` rows, a month's net burn also to its hire cost, and the what-if's own inputs to nothing in the books.)_ **Drill-down from the Custom line.** `resultParents` (`src/lineage.ts`) should treat `custom` rows like `base` rows, so the chart's numbers lead to their parent numbers. Chunk C.
7. **The practice run has no saved what-if.** The Decision Lab is built on it in Wave 3; S9 owns `packages/mock-run` in Wave 2. A practice version and its Custom line are added there by agreement with S9, before chunk E.
8. **The answer key has no Custom rows,** and it waits for the owner's sign-off. Custom's worked examples live in the engine's own tests (as S8.8.7's hire tests do), unless Arnav decides to add them to the key.
9. **What a bank-account answer changes is not written yet.** Where the question lives is settled: S13's action item [`bank_account_to_confirm`](checks.md#bank_account_to_confirm) asks "Is {account name} a bank account?", the founder answers yes or no, and the item closes. That answer changes cash and runway. But rules.md section 2 counts only the accounts QuickBooks marks `is_bank`, and no rule yet says how the founder's answer overrides that in the engine's inputs. That rule, and where the answer is kept for the engine to read, are for the Wave 2 main session to place (it changes Base, so it is not a what-if). This page defines only the history entry, with its answer.
10. **Index links.** The engine index ([README.md](README.md)) and the data dictionary don't list this page or the two tables yet; they're added with chunk B, when their owner allows. _(Done in chunk B, 30 Nov: the index lines, the store's section in [README.md](README.md#the-what-if-and-decisions-store-s10-chunk-b-30-nov-2026) and the [dictionary](../data/dictionary.md#what-ifs-and-decisions-s101).)_
