# The back-test (S8.5.3)

Back to the [engine index](README.md) · the rules: [rules.md](rules.md) sections 10 and 11.

**The question:** if the engine had run six months ago, how close would its forecast have been to what then happened? Arnav, 29 Nov 2026: **"Cash, money in, money out"**: compare month-end cash, cash coming in and cash going out, for Base, Best and Worst, and say whether reality stayed between Worst and Best.

## Method

1. **Two runs on the same books.** The engine runs on the practice company twice: as of **19 May 2026** (six months before its as-of date) and as of **19 Nov 2026** (today's run). A run never sees a row dated after its as-of date, so the May run knows only what was in the books on 19 May: 18 finished months (Nov 2024 – Apr 2026) and the first 19 days of May. Nothing else changes; the rules are the same (`computeBacktest` in `packages/engine/src/backtest.ts`).
2. **The months compared** are the May run's forecast months that have finished by 19 Nov: **May to October 2026** (forecast months 1 to 6). November is not finished, so it is left out.
3. **What is compared**, per month and per scenario:
   - **money in:** the forecast's Cash Revenue `R(k)` against the month's real Cash Revenue;
   - **money out:** the forecast's Cash Burn `O(k)` against the month's real Cash Burn;
   - **month-end cash:** the forecast's ending cash `E(k)` against the real cash on the month's last day.
   - May was already under way on 19 May. Its money in and money out are compared as full months (the forecast's `R(1)` and `O(1)` are full-month figures). Its month-end cash is fair as it is: the forecast took only the 12 days left of May from cash on 19 May (rules.md section 11).
4. **How far off:** for each scenario, the mean over the months of |forecast − actual| ÷ |actual| (each month rounded to a basis point, then the mean rounded), and the mean month-end cash gap in dollars.
5. **Between Worst and Best:** a month counts when its real month-end cash is at or between Worst's and Best's.
6. **What happened** comes from today's run. The test checks it against the independent answer key (`cash_revenue`, `cash_burn`, `cash_month_end` for May to October 2026), and checks that the tables below are exactly what the engine says (`packages/engine/src/backtest.test.ts`), so the tables cannot go out of date. The rates quoted under "What it tells us" are not checked by a test: they were read off the May run, and change only when the rules or the practice books do.

## Results (practice company, as of 19 May 2026)

<!-- backtest-results:start -->

### Month-end cash

| Month    | Worst         | Base          | Best          | What happened | Between Worst and Best |
| -------- | ------------- | ------------- | ------------- | ------------- | ---------------------- |
| May 2026 | $1,143,420.44 | $1,150,435.15 | $1,156,611.93 | $1,161,484.87 | no                     |
| Jun 2026 | $1,039,567.41 | $1,084,722.53 | $1,121,656.34 | $1,091,463.94 | yes                    |
| Jul 2026 | $914,350.58   | $1,020,248.06 | $1,101,775.21 | $1,009,479.35 | yes                    |
| Aug 2026 | $765,471.97   | $958,033.45   | $1,097,196.69 | $938,752.11   | yes                    |
| Sep 2026 | $590,068.52   | $899,346.43   | $1,108,546.50 | $865,064.50   | yes                    |
| Oct 2026 | $384,665.30   | $845,752.18   | $1,136,883.01 | $793,402.59   | yes                    |

### Money in (Cash Revenue)

| Month    | Worst      | Base       | Best       | What happened |
| -------- | ---------- | ---------- | ---------- | ------------- |
| May 2026 | $18,149.58 | $27,224.38 | $27,224.38 | $22,200.12    |
| Jun 2026 | $14,519.66 | $32,669.26 | $32,669.26 | $22,188.32    |
| Jul 2026 | $11,615.73 | $39,203.11 | $39,203.11 | $22,199.72    |
| Aug 2026 | $9,292.58  | $47,043.73 | $47,043.73 | $21,686.16    |
| Sep 2026 | $7,434.06  | $56,452.48 | $56,452.48 | $21,170.81    |
| Oct 2026 | $5,947.25  | $67,742.98 | $67,742.98 | $21,178.65    |

### Money out (Cash Burn)

| Month    | Worst       | Base        | Best       | What happened |
| -------- | ----------- | ----------- | ---------- | ------------- |
| May 2026 | $102,403.22 | $93,356.68  | $77,400.01 | $104,990.25   |
| Jun 2026 | $118,372.69 | $98,381.88  | $67,624.85 | $94,691.14    |
| Jul 2026 | $136,832.56 | $103,677.58 | $59,084.24 | $101,728.57   |
| Aug 2026 | $158,171.19 | $109,258.34 | $51,622.25 | $91,672.42    |
| Sep 2026 | $182,837.51 | $115,139.50 | $45,102.67 | $94,881.27    |
| Oct 2026 | $211,350.47 | $121,337.23 | $39,406.47 | $93,954.39    |

### How far off, on average

| Scenario | Money in | Money out | Month-end cash | Month-end cash, mean gap |
| -------- | -------- | --------- | -------------- | ------------------------ |
| Worst    | 49.08%   | 58.70%    | 19.58%         | $170,350.52              |
| Base     | 108.32%  | 14.43%    | 2.54%          | $22,412.12               |
| Best     | 108.32%  | 41.83%    | 16.78%         | $145,461.37              |

### Projected runway

| Scenario | Said on 2026-05-19                 | Says on 2026-11-19                 |
| -------- | ---------------------------------- | ---------------------------------- |
| Worst    | runs out in Dec 2026 (month 8)     | runs out in May 2027 (month 7)     |
| Base     | cash-flow positive, never runs out | cash-flow positive, never runs out |
| Best     | cash-flow positive, never runs out | cash-flow positive, never runs out |

5 of 6 months ended between Worst and Best.

<!-- backtest-results:end -->

## What it tells us

**Since 5 Dec 2026 (ADR-0101, the Cash-Flow Projection Logic Spec),** Base takes its growth from the full history and starts from the last complete month; Worst and Best take the single worst and best month in the last 6 complete months (since 4 Dec, polish item 15). The rates below were read off the May run.

- **Base's money in was far too hopeful.** On 19 May the full history (November 2024 to April 2026) had revenue growing 24.89% a month, so Base grew money in at the 20% cap from April's level. That pace belongs to the company's early months: Cash Revenue in fact stayed near $22,000 and eased to about $21,000. Base was 108% too high on average, and by October it expected $67,743 against $21,179.
- **Base's money out was too high too.** Costs grew 5.38% a month over the full history; real Cash Burn fell from about $105,000 in May to about $94,000 in October. Base was 14% too high on average.
- **The two errors cancelled in month-end cash.** Too much money in against too much money out left Base's month-end cash 2.5% off on average (a mean gap of $22,412), closer than the old 6-month rule's 6%. That closeness comes from two misses offsetting, not from either half being right.
- **Worst and Best bracket the books widely.** Their months were extreme (Best's revenue month grew 78%, Worst's fell 44%, both held at the 20% cap), so held for months on end they are a stress case and an upside case, not a forecast. Reality ended between them in 5 of the 6 months (only May, the month already under way, beat Best).
- **Runway: Base and Best say the company never runs out.** With money in growing at the cap, Base turns cash-flow positive, both on 19 May and today. Worst ran out in December 2026 on 19 May; today's run says May 2027.

**For Arnav to weigh:** the spec's full-history Base reads a fast-growing early stretch as today's pace. For a company whose growth has slowed, as here, Base becomes an upside case. The rule is the spec's and ADR-0101 is Proposed; any change to it is Arnav's.

What would change these numbers is a rule change (the windows, the caps or the starting values), and any such change must be Arnav's. The back-test is a report, not a pass/fail gate: its test checks the page matches the engine, not that the forecast was close. It builds the method the track record (S8.8.1, chunk F) uses for every month.
