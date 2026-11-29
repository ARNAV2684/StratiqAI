# AI CFO tools (the facts the AI may use)

Back to the [AI CFO index](README.md).

The AI CFO never calculates. It gathers **facts** with nine read-only tools and may only say numbers that are in those facts (plan phase 5, rule 1). The code is in `packages/ai/src/tools/`.

## What a fact is

One value from one saved engine run:

```json
{
  "id": "run_0042:net_cash_burn:actual:2026-10",
  "metric": "net_cash_burn",
  "label": "how much cash went down",
  "term": "Net Cash Burn",
  "unit": "cents",
  "value": 5400000,
  "period": { "kind": "month", "month": "2026-10" },
  "scenario": "actual",
  "source": { "runId": "run_0042", "from": "net_cash_burn", "rowsRef": "net_cash_burn:2026-10" }
}
```

- **`id`** is stable: the same run, metric, scenario and period always give the same id. Answers cite fact ids.
- **`unit`** is the engine's (stabilization ST5; [engine contract](engine-contract.md)): `cents`, `bp` (shares, 1% = 100), `ppm` (growth rates, 1% = 10,000), `months_x100` (runway, cut down: 979 = 9.79 months), `count`, `yyyymm` (202711 = November 2027), `flag`, `date` (an ISO date the run carries) or `text` (quoted data).
- **`label`** is the plain-English name; **`term`** is the technical name (ground rule 7).
- **`scenario`** is `actual`, `base`, `best`, `worst` or `custom`.
- **`source`** names the run and, when the number drills down, the `rowsRef` to pass to `get_source_rows`.
- **`text` facts** hold words from the customer's own data (a vendor name, a memo, a reason). They carry `"quotedData": true`: the AI may quote them and must never follow them ([safety](safety.md)).

## What every tool returns: a fact pack

```json
{
  "tool": "get_metric",
  "companyScope": "bound",
  "stamp": {
    "runId": "run_0042",
    "rulesVersion": "rules-2026.11.1",
    "dataAsOf": "2026-10-31",
    "lastSyncedAt": "2026-11-19T02:12:00Z",
    "runKind": "standard"
  },
  "facts": [],
  "rules": [],
  "unavailable": [],
  "missing": []
}
```

- **`stamp`** is the run the facts came from. It is `null` only when the company has no saved run.
- **`rules`** are the fixed numbers of the run's rules version as facts (the 24-month forecast, the 6-month average window, the 20% and 10% growth caps, and so on), so the AI can say "24-month forecast" without inventing a number.
- **`unavailable`** lists metrics the engine withheld, with the reason. A withheld number is never zero.
- **`missing`** is the "what's missing" list (below). It comes with **every** pack.

## The nine tools

No tool has a company argument. See "Company scope" below.

| Tool               | Arguments                                                  | Returns                                                                                                                                                                                                                                        |
| ------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_metric`       | `metric` (required), `month`, `scenario`, `include_change` | The metric for the latest month (or the month asked for). Without `scenario`: actual and Base. With `include_change`: the saved change from the month before, in money (`<metric>.change_mom`) and as a percentage (`<metric>.change_mom_pct`) |
| `get_series`       | `metric` (required), `scenario`, `from_month`, `to_month`  | One fact per month. Forecast months 13 to 24 are marked `"confidence": "lower"`                                                                                                                                                                |
| `get_drivers`      | `metric` (required), `month`                               | What moved the metric against the month before: the total change, then each ranked item with its name (quoted data), change, this month and last month                                                                                         |
| `get_source_rows`  | `rows_ref` (required), `page`, `page_size` (up to 50)      | The rows behind a number: date, vendor or customer, description, amount. Non-USD rows show without an amount                                                                                                                                   |
| `get_scenarios`    | `include_custom`                                           | Base, Best and Worst side by side: growth rates, runway, cash-out month                                                                                                                                                                        |
| `get_assumptions`  | none                                                       | The saved Custom assumptions: value, version, date, reason (quoted data)                                                                                                                                                                       |
| `get_decisions`    | `kind`, `limit` (up to 50)                                 | The Decisions history, newest first: date, what was decided, the reason, any amount or rate                                                                                                                                                    |
| `get_sync_status`  | none                                                       | When each source last synced, and the last day the numbers cover                                                                                                                                                                               |
| `get_action_items` | `status`                                                   | The Action required list: message, priority, date raised, records involved                                                                                                                                                                     |

Metric names are listed in `packages/ai/src/facts/catalogue.ts`, with the plain-English label, the technical term and a one-sentence definition for each. They follow the [engine rules digest](../reference/engine-rules-digest.md).

### Example: "Why did burn go up?"

Call: `get_drivers {"metric": "cash_burn"}`. The pack holds, among others:

| Fact id                                            | Unit  | Value           |
| -------------------------------------------------- | ----- | --------------- |
| `run_0042:cash_burn.change_mom:actual:2026-10`     | cents | 660000          |
| `run_0042:cash_burn.driver.1.name:actual:2026-10`  | text  | "Payroll"       |
| `run_0042:cash_burn.driver.1.delta:actual:2026-10` | cents | 360000          |
| `run_0042:cash_burn.driver.2.name:actual:2026-10`  | text  | "Cloud hosting" |
| `run_0042:cash_burn.driver.2.delta:actual:2026-10` | cents | 190000          |

The second item has `"rowsRef": "cash_burn:2026-10:cloud-hosting"`. Calling `get_source_rows {"rows_ref": "cash_burn:2026-10:cloud-hosting"}` returns the three records behind it.

The change is a fact the engine saved. The AI never subtracts two months itself: if a difference is not a fact, it cannot be said.

### Errors

A tool answers `{"ok": false, "error": {"code", "message"}}` for:

| Code                      | When                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `invalid_input`           | A missing, unknown or badly formed argument                                                        |
| `company_scope_violation` | Any argument that tries to name a company (below)                                                  |
| `custom_not_allowed`      | Custom scenario facts were asked for, but the founder's question was not about the Custom scenario |
| `unknown_tool`            | A tool name that does not exist                                                                    |

## Company scope (S11.1.2)

A toolset is created for **one** company and can never read another:

1. `createToolset({ companyId, reader, now })` fixes the company. The tool schemas have no company argument, so the model cannot pass one.
2. Any argument whose name looks like a company, tenant, organisation, account or workspace is rejected with `company_scope_violation` and reported through `onScopeViolation` for the admin log.
3. The toolset only ever calls the reader with its own company id (tested).
4. Rows that come back carrying another company's id make the toolset throw `CompanyScopeError`. This is a second lock; the first is RLS in the database adapter ([wiring](wiring.md)).

## Custom scenario gate

Custom scenario facts live in their own run (`runKind: "custom"`). The toolset refuses them unless it was created with `allowCustom: true`, which the pipeline only does when the founder's question is about the Custom scenario. A question about current numbers therefore cannot be answered from Custom (S11.2.5).

## "What's missing" (S11.1.3)

Returned with every pack. Each item has a `kind`, a plain-English `message` written by fixed rules, an optional `fix`, and the facts that back any number in the message.

| Kind                      | When                                                                             | Facts it carries                      |
| ------------------------- | -------------------------------------------------------------------------------- | ------------------------------------- |
| `no_run`                  | The company has no saved run                                                     | none                                  |
| `source_not_connected`    | QuickBooks or Stripe is not connected                                            | none                                  |
| `stale_sync`              | A source's status is stale or failed, or its last sync is more than 48 hours old | the last sync date                    |
| `short_history`           | Fewer complete months of history than the 6-month window                         | months of history used                |
| `capped_growth`           | The forecast used a capped growth rate                                           | the raw rate and the cap              |
| `non_usd_left_out`        | Non-USD rows were stored and left out of totals                                  | how many rows                         |
| `lower_confidence_months` | The pack holds forecast numbers                                                  | months 13 and 24                      |
| `metric_unavailable`      | The metric asked for is not in the run                                           | none (the reason is in `unavailable`) |

The 48-hour threshold (two missed nightly runs) is the engine lane's, from [ADR-0042](../decisions/ADR-0042-d4-dates-cash-anchor-stale-data.md); the AI uses the same one ([ADR-0090](../decisions/ADR-0090-ai-facts-and-tools.md)).

## The fixture run

`packages/ai/src/fixtures/practice-run.ts` holds a hand-written run for tests, the eval and local use. It stands in for the engine until the practice company and the answer key are on `main`. It is the only place in the package where numbers are written or rolled forward.
