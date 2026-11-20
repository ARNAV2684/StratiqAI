# S4 — Decision Lab ("What if…")

**Objective:** model any decision on top of a scenario and instantly see what it does to our months of money left.

## Scope
- Scenario selector: Base / Best / Worst / Custom (sliders for growth of money in and money out)
- Levers (each with a toggle, amount and start month):
  - Hire
  - Fundraise
  - Lose a customer
  - Win a deal
  - Cut a cost
  - Raise prices
- Live chart: the current path (ghost) vs the path with decisions, cash-out markers, and a 12-month safety line
- Result strip: months left before → after, cash-out date, lowest cash point
- Nova's verdict updates live; Save to Memory; `?hire=2` URL pre-load

## Acceptance checks
- [x] Any lever updates the chart, numbers and verdict instantly
- [x] `?hire=2` pre-loads two engineers
- [x] A saved decision appears in Memory

## Result
**Done.** 6 levers plus 4 scenarios (including custom sliders) give a live chart with a ghost path, a 12-month line, a cash-out marker, a result strip, a per-lever impact table and the Nova verdict. Fixed a logic bug: a big raise no longer claims "default alive" unless we actually reach profit.
