# The saved-run contract

Back to the [engine index](README.md) · the rules: [rules.md](rules.md) · the result format: [answer-key-format.md](../data/answer-key-format.md)

Written 21 Nov 2026 for S2.2.6. **Every number a founder sees comes from a saved run.** Screens, Nova and emails read a run; they never calculate (rule 6, lesson E18). This page says what a run looks like, so the screens built in S2 on a practice run keep working when S9 swaps in real runs.

## In plain words

After every calculation the engine saves one **run**: a short record about the run, then every result as a row: _this metric, for this month (or "as of" today), in this case (actual, Base, Best or Worst), is this value_. Runs are never changed after they are saved (S8.4.2). A screen asks for the latest run and looks values up. It doesn't add, subtract, multiply or divide them.

Until S9, there is one run: the **practice run** for the made-up practice company, Fernhollow Software, Inc., as of 19 Nov 2026. Its results are the answer key (`docs/data/answer-key.csv`), copied row for row, so the practice numbers are the right numbers for the practice company, not invented ones. The answer key still waits for the owner's sign-off (#207).

## The shape

The types are in [`packages/mock-run/src/contract.ts`](../../packages/mock-run/src/contract.ts).

**The run record** (S8.4.1, `engine_runs`):

| Field                 | Meaning                                                                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run_id`              | The run's ID                                                                                                                                          |
| `created_at`          | When it was saved (UTC)                                                                                                                               |
| `trigger`             | `first_load`, `nightly`, `refresh` (a sync), `webhook` (a change Stripe or QuickBooks sent), `custom_saved`, `manual`, or `mock` for the practice run |
| `status`              | `succeeded` or `failed`; screens use the latest successful run (S8.4.5)                                                                               |
| `data_version`        | Which sync runs (or fixture set) it read                                                                                                              |
| `rules_version`       | The version line of [rules.md](rules.md), today `2026.11.29-1`                                                                                        |
| `assumptions_version` | The assumptions it used (L13, L14)                                                                                                                    |
| `input_hash`          | A fingerprint of the inputs; the practice run uses the answer key's SHA-256                                                                           |
| `is_mock`             | True only for the practice run, so a screen can mark "practice numbers"                                                                               |

**The company** the run is for: ID, name, `usd`, whether it's a test company, the first day the data covers, and the "data as of" date.

**Each result row** (S8.4.2, `engine_results`), the same as the answer key:

| Field      | Meaning                                                                                                                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metric`   | A name from the metric map; a keyed metric carries the ID of its row after the first colon (`expense_by_vendor:qb:vendor:56`), never its name (Arnav, 29 Nov 2026: "By ID, name shown") |
| `period`   | A month `YYYY-MM`, or `as-of`                                                                                                                                                           |
| `scenario` | Empty for actuals; `base`, `best` or `worst` for the forecast. Custom is chart-only, never saved                                                                                        |
| `value`    | An integer in `unit`, or null when unavailable                                                                                                                                          |
| `unit`     | `cents`, `bp`, `ppm`, `count`, `flag`, `months_x100`, `yyyymm`, or `unavailable`                                                                                                        |
| `label`    | The name a screen shows for a keyed row (the vendor's name, "no vendor"); empty otherwise. `keyedResults` returns it beside the key                                                     |
| `sources`  | The canonical row IDs behind the figure (S8.4.3); empty in the practice run until S2.6.4                                                                                                |

**Reading it:** a `RunReader` has one method, `latest(companyId)`. The practice reader is `mockRunReader`. The app reads a company's run through `companyRun(source, company)` in `apps/app/src/lib/run/company-run.ts` (S9 chunk A) instead, because a company may have no run yet and `latest` must return one. It returns the practice run for the practice company (by its fixed ID); for any other company, its latest successful run read through the read API (`@stratiq/db/engine-runs`) and mapped row for row onto this contract; or "still reading" when it has none. Three lookups (`findResult`, `seriesOf`, `keyedResults`) find rows and never compute.

## How it's enforced

- `pnpm lint` runs the import walls ([`packages/config/src/walls.mjs`](../../packages/config/src/walls.mjs), rule 4, "screens never calculate"). It fails when:
  - any code imports the Nova snapshot in `reference/nova/` (its maths is never ported);
  - a screen (`.tsx` in `apps/` or `packages/ui/`) imports the engine;
  - a file that reads a run does sums on its values (`.reduce(` or arithmetic on a `.value`).
- Turning cents into "$793,402" is formatting, not calculating. It lives in one shared formatter in `packages/ui` (S2.2.2), which doesn't read runs itself.
- The mock-run tests fail if the practice run drifts from the answer key. After the answer key changes, run `pnpm mock-run:build`.

## What S8 must do with this

S8.4 saves the engine's output in this shape, or changes this page on purpose first. **Since S8 chunk C (29 Nov 2026)** it does: the tables `engine_runs`, `engine_results` and `result_sources` hold these fields ([dictionary](../data/dictionary.md#saved-engine-runs-s84)), except `is_mock`, which only the practice run carries; `engine_runs` adds `company_id`, `as_of`, `result_count` and a failed run's `error`, which the reader (S8.7.1) will map onto this shape, `save_engine_run` writes a run with all its results at once, and `latest_engine_run` is the newest run that succeeded. Two changes made on purpose: every result row has a `label`, and a keyed metric is filed by its row's ID (Arnav, 29 Nov: "By ID, name shown"); the triggers include the syncs (`first_load`, `refresh`). **Since S8 chunk E (30 Nov 2026)** the read functions are in `@stratiq/db/engine-runs` (S8.7.1, S8.7.2): the latest run, a number, a series, Base/Best/Worst, keyed numbers and the drill-down. Mapping them onto `RunReader`, with the run facts, waits for S8.8 and S9. The facts the competitor-study screens need (S8.8: track record, evidence counts, honest-state status, insight and good-news facts, AI and cloud spend) are added to this contract as their S2.6 pieces are built, each first on the practice run.

**Since S8 chunk F (30 Nov 2026)** the engine works the competitor-study facts out itself (Arnav, 30 Nov: "With the run's numbers": no database change):

| Fact (S2.6 piece)                            | Where it is                                                                                                                                                                                              | Rule                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Insights (S2.6.5)                            | Result rows `insight_spending_*`, `insight_revenue_*`: totals, change, share, in flight, and per mover its change, rank, share, before and after                                                         | [15](rules.md#15-insight-facts-s884)                   |
| Good news (S13)                              | Result rows `good_news_plan_growing:*`, `good_news_cost_falling:*`, `good_news_annual_cash_forward:*`, each with `_rank` (and `_bp`)                                                                     | [16](rules.md#16-good-news-facts-s885)                 |
| AI and cloud spend (S2.6.9)                  | Result rows `ai_spend:<vendor>`, `cloud_spend:<vendor>`, `ai_cloud_spend_total` per month                                                                                                                | [17](rules.md#17-ai-and-cloud-spend-s886-adr-0047)     |
| Track record (S2.6.18)                       | Result rows `track_record_projected_cash`, `track_record_actual_cash`, `track_record_hit` per call month; `track_record_calls`, `track_record_hits` as of the run ("Cash calls within 10%": a new label) | [18](rules.md#18-the-track-record-s881)                |
| Hire what-ifs (S2.6.22)                      | Not saved: `computeCustomForecast` in `@stratiq/engine`, Custom's trial run with hire lines (S10 calls it)                                                                                               | [19](rules.md#19-hires-in-custom-s887-l19)             |
| Evidence counts, trust line (S2.6.3, S2.6.4) | Read API: `evidenceCounts` (one number) and `runEvidence` (the whole run)                                                                                                                                | [20](rules.md#20-honest-states-and-evidence-s882-s883) |
| Honest states (S2.6.1)                       | Read API: `resultStatus` (final, open month, estimated, not enough history; confidence; data age)                                                                                                        | [20](rules.md#20-honest-states-and-evidence-s882-s883) |

The practice run carries all the new rows (`pnpm mock-run:build`); its hand-made mock facts (`practice-facts.ts`) are unchanged. Two differences from the mock facts, for S9 to map: the track record judges cash three months on, so its items are cash calls (projected and real cash), not runway months; and the practice company has no vendor on the AI and cloud list ("Cloudharbor Hosting" isn't one), so its real AI and cloud spend is zero where the mock shows Cloudharbor. Mapping these onto `RunReader`'s `RunFacts` is S9's (S9.6).
