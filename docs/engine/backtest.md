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
| May 2026 | $1,143,420.44 | $1,150,689.07 | $1,156,611.93 | $1,161,484.87 | no                     |
| Jun 2026 | $1,039,567.41 | $1,086,024.06 | $1,121,656.34 | $1,091,463.94 | yes                    |
| Jul 2026 | $914,350.58   | $1,022,623.64 | $1,101,775.21 | $1,009,479.35 | yes                    |
| Aug 2026 | $765,471.97   | $961,017.85   | $1,097,196.69 | $938,752.11   | yes                    |
| Sep 2026 | $590,068.52   | $901,825.03   | $1,108,546.50 | $865,064.50   | yes                    |
| Oct 2026 | $384,665.30   | $845,765.05   | $1,136,883.01 | $793,402.59   | yes                    |

### Money in (Cash Revenue)

| Month    | Worst      | Base       | Best       | What happened |
| -------- | ---------- | ---------- | ---------- | ------------- |
| May 2026 | $18,149.58 | $25,986.14 | $27,224.38 | $22,200.12    |
| Jun 2026 | $14,519.66 | $29,765.07 | $32,669.26 | $22,188.32    |
| Jul 2026 | $11,615.73 | $34,093.54 | $39,203.11 | $22,199.72    |
| Aug 2026 | $9,292.58  | $39,051.46 | $47,043.73 | $21,686.16    |
| Sep 2026 | $7,434.06  | $44,730.36 | $56,452.48 | $21,170.81    |
| Oct 2026 | $5,947.25  | $51,235.09 | $67,742.98 | $21,178.65    |

### Money out (Cash Burn)

| Month    | Worst       | Base        | Best       | What happened |
| -------- | ----------- | ----------- | ---------- | ------------- |
| May 2026 | $102,403.22 | $91,462.49  | $77,400.01 | $104,990.25   |
| Jun 2026 | $118,372.69 | $94,430.08  | $67,624.85 | $94,691.14    |
| Jul 2026 | $136,832.56 | $97,493.96  | $59,084.24 | $101,728.57   |
| Aug 2026 | $158,171.19 | $100,657.25 | $51,622.25 | $91,672.42    |
| Sep 2026 | $182,837.51 | $103,923.18 | $45,102.67 | $94,881.27    |
| Oct 2026 | $211,350.47 | $107,295.07 | $39,406.47 | $93,954.39    |

### How far off, on average

| Scenario | Money in | Money out | Month-end cash | Month-end cash, mean gap |
| -------- | -------- | --------- | -------------- | ------------------------ |
| Worst    | 49.08%   | 58.70%    | 19.58%         | $170,350.52              |
| Base     | 73.01%   | 8.48%     | 2.66%          | $23,461.45               |
| Best     | 108.32%  | 41.83%    | 16.78%         | $145,461.37              |

### Projected runway

| Scenario | Said on 2026-05-19             | Says on 2026-11-19              |
| -------- | ------------------------------ | ------------------------------- |
| Worst    | runs out in Dec 2026 (month 8) | runs out in May 2027 (month 7)  |
| Base     | cash-flow positive, 24+ months | runs out in Oct 2027 (month 12) |
| Best     | cash-flow positive, 24+ months | cash-flow positive, 24+ months  |

5 of 6 months ended between Worst and Best.

<!-- backtest-results:end -->

## What it tells us

**Since 24 Dec 2026 ([ADR-0111](../decisions/ADR-0111-base-last-12-changes.md)),** Base grows at the average of the last 12 monthly changes; before that it took the whole history (ADR-0101). It starts from the last complete month. Worst and Best take the single worst and best month in the last 6 complete months (since 4 Dec, polish item 15). The rates below were read off the May run.

- **Base's money in was still too hopeful.** On 19 May the last 12 changes had revenue growing 14.54% a month, because they still held the fast months of 2025. Cash Revenue in fact stayed near $22,000 and eased to about $21,000. Base was 73% too high on average (108% under the old rule), and by October it expected $51,235 against $21,179.
- **Base's money out was close.** The last 12 changes had costs growing 3.24% a month; real Cash Burn fell from about $105,000 in May to about $94,000 in October. Base was 8.5% off on average (14% under the old rule).
- **Month-end cash was 2.7% off on average** (a mean gap of $23,461), about the same as the old rule's 2.5%. Part of that closeness is two misses offsetting: too much money in against too much money out.
- **Worst and Best bracket the books widely.** Their months were extreme (Best's revenue month grew 78%, Worst's fell 44%, both held at the 20% cap), so held for months on end they are a stress case and an upside case, not a forecast. Reality ended between them in 5 of the 6 months (only May, the month already under way, beat Best).
- **Runway: the rule catches up as growth slows.** On 19 May Base still turned cash-flow positive. Six slower months later the fast ones have left the window, and today's Base runs out in October 2027. Worst ran out in December 2026 on 19 May; today's run says May 2027.

**For Arnav to weigh:** 12 changes follow a slowdown faster than the whole history does, but not at once: for up to a year after growth slows, Base still leans on the faster months. ADR-0111 is Proposed; any change to it is Arnav's.

What would change these numbers is a rule change (the windows, the caps or the starting values), and any such change must be Arnav's. The back-test is a report, not a pass/fail gate: its test checks the page matches the engine, not that the forecast was close. It builds the method the track record (S8.8.1, chunk F) uses for every month.
