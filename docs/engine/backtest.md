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
| May 2026 | $1,144,515.47 | $1,145,699.55 | $1,147,794.86 | $1,161,484.87 | no                     |
| Jun 2026 | $1,055,295.57 | $1,062,907.76 | $1,076,661.28 | $1,091,463.94 | no                     |
| Jul 2026 | $957,870.26   | $975,614.58   | $1,008,282.17 | $1,009,479.35 | no                     |
| Aug 2026 | $851,796.83   | $883,738.21   | $943,799.38   | $938,752.11   | yes                    |
| Sep 2026 | $736,598.22   | $787,190.55   | $884,603.71   | $865,064.50   | yes                    |
| Oct 2026 | $611,760.99   | $685,877.14   | $832,385.39   | $793,402.59   | yes                    |

### Money in (Cash Revenue)

| Month    | Worst      | Base       | Best       | What happened |
| -------- | ---------- | ---------- | ---------- | ------------- |
| May 2026 | $20,969.39 | $20,969.39 | $26,382.26 | $22,200.12    |
| Jun 2026 | $20,000.50 | $20,000.50 | $31,658.71 | $22,188.32    |
| Jul 2026 | $19,076.38 | $19,076.38 | $37,990.45 | $22,199.72    |
| Aug 2026 | $18,194.96 | $18,194.96 | $45,588.54 | $21,686.16    |
| Sep 2026 | $17,354.26 | $17,354.26 | $54,706.25 | $21,170.81    |
| Oct 2026 | $16,552.41 | $16,552.41 | $65,647.50 | $21,178.65    |

### Money out (Cash Burn)

| Month    | Worst       | Base        | Best        | What happened |
| -------- | ----------- | ----------- | ----------- | ------------- |
| May 2026 | $102,394.19 | $99,335.32  | $99,335.32  | $104,990.25   |
| Jun 2026 | $109,220.40 | $102,792.29 | $102,792.29 | $94,691.14    |
| Jul 2026 | $116,501.69 | $106,369.56 | $106,369.56 | $101,728.57   |
| Aug 2026 | $124,268.39 | $110,071.33 | $110,071.33 | $91,672.42    |
| Sep 2026 | $132,552.87 | $113,901.92 | $113,901.92 | $94,881.27    |
| Oct 2026 | $141,389.64 | $117,865.82 | $117,865.82 | $93,954.39    |

### How far off, on average

| Scenario | Money in | Money out | Month-end cash | Month-end cash, mean gap |
| -------- | -------- | --------- | -------------- | ------------------------ |
| Worst    | 14.24%   | 26.35%    | 9.48%          | $83,635.00               |
| Base     | 14.24%   | 14.01%    | 5.96%          | $53,103.26               |
| Best     | 101.87%  | 14.01%    | 1.73%          | $15,543.19               |

### Projected runway

| Scenario | Said on 2026-05-19              | Says on 2026-11-19              |
| -------- | ------------------------------- | ------------------------------- |
| Worst    | runs out in Mar 2027 (month 11) | runs out in Jul 2027 (month 9)  |
| Base     | runs out in Apr 2027 (month 12) | runs out in Nov 2027 (month 13) |
| Best     | more than 24 months             | more than 24 months             |

3 of 6 months ended between Worst and Best.

<!-- backtest-results:end -->

## What it tells us

- **The forecast was too gloomy about spending.** On 19 May the 6-month window had costs growing 3.48% a month (Base and Best), and the 3-month window 6.67% (Worst). Real Cash Burn then fell, from about $105,000 in May to about $94,000 in October, so every scenario's money out drifted above reality. Base was 14% too high on average.
- **Money in held flat while Base and Worst expected it to fall.** The 6-month window had revenue shrinking 4.62% a month (Base and Worst); in fact Cash Revenue stayed near $22,000 and eased to about $21,000. Base was 14% too low on average.
- **Best's money in was far too high** (102% off on average). Its rate comes from the full history (24.89% a month, held at the 20% cap): the company's early growth, which had stopped. This is the case ADR-0054 asks the screen and the AI CFO to say out loud ("Best assumes your early growth pace continues").
- **Month-end cash ended up near Best.** Spending came in lower than forecast, so real cash beat even Best for May to July, then sat between Worst and Best from August. Base's month-end cash was 6% off on average.
- **Runway was understated, never overstated.** On 19 May, Base said the money runs out in April 2027; today's run says November 2027. That is the safe direction for a founder, and it is what the cost window did: it carried forward a stretch of rising spending that then stopped.

What would change these numbers is a rule change (the windows, the caps or the starting values), and any such change must be Arnav's. The back-test is a report, not a pass/fail gate: its test checks the page matches the engine, not that the forecast was close. It builds the method the track record (S8.8.1, chunk F) will use for every month.
