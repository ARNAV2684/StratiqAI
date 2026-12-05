# ADR-0102 · Equipment and other fixed assets are investing money

- **Status:** Proposed. Arnav took the plan on 5 Dec 2026 ("Yes, write the plan") and gave the go for the build ("Go: Chunk A, then B"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 5 Dec 2026
- **Amends:** [ADR-0044](ADR-0044-d8-account-mapping.md) (the five cash-flow classes). Its other parts stand.
- **Rules version:** `2026.12.05-2`
- **Plan:** `master-plan\LOGIC-CHANGES-PLAN.md`, Chunk B

## Context

Anshuman's _Finding the drivers of net operating burn_ (1 Dec 2026) treats buying equipment as investing money, not operating money: a laptop or a machine bought for cash is a one-off, and it should not make the month's operating burn look worse than the business is.

Until now every account that was not a bank, a card, financing or setup was `operating` (ADR-0044). A QuickBooks `Fixed Asset` account (equipment, furniture, vehicles, buildings) was therefore operating, so buying a $6,000 machine raised Operating Net Burn by $6,000 that month.

## Decision

- A new cash-flow class, **`investing`**, for accounts of QuickBooks type `Fixed Asset`.
- `Other Asset` accounts (security deposits, long-term prepaid amounts) stay `operating`: they are part of running the business.
- **Investing outflows** = bank money out of class `investing` + card purchases of class `investing`. **Investing inflows** = bank money in of class `investing` (selling equipment).
- **Cash Burn** = Operating cash outflows + Financing outflows + Investing outflows.
- **Cash Revenue** = Operating cash inflows + Investing inflows. Money in from selling equipment is filed by customer like any other money in, so money in by customer still adds up to Cash Revenue.
- **Operating Net Burn** = Operating cash outflows − Operating cash inflows, with investing money left out.
- The saved run carries two new monthly rows, `investing_outflows` and `investing_inflows`.

## Consequences

- **Cash Burn, Cash Revenue, Net Cash Burn, runway, the forecast and the bank tie-out do not change.** Fixed-asset money was already in them, as operating money; it only moves to its own class.
- **Operating Net Burn and the operating in/out rows** drop by any equipment bought (and rise by any equipment sold) in the month.
- On the practice company (one `Fixed Asset` account, Computer Equipment, with three laptop purchases from the bank) Operating Net Burn and operating cash outflows drop by $7,600 in March 2025, $9,800 in September 2025 and $6,400 in March 2026, and `investing_outflows` holds those amounts. Every other number, runway and the forecast included, is unchanged. The engine and the answer key agree row for row.
- The database's check on `qb_accounts.cash_flow_class` allows `investing`, and the migration moves saved `Fixed Asset` accounts from `operating` to `investing`. Runs saved before it keep their numbers (runs are never overwritten); the next run uses the new class.
- The Cash Burn drill-down gains a line, "Equipment and other investments".
