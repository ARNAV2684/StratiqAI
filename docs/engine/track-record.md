# The track record (S8.8.1)

Back to the [engine index](README.md) · the exact rule: [rules.md section 18](rules.md#18-the-track-record-s881)

How often StratiqAI's forecast has been right about the founder's own cash. No competitor shows this ([the competitor study](../plan/research/competitor-screens/README.md)); it is the Memory page's "Cash calls within 10%: N of M" panel (S2.6.18, S12.8.3).

## The method, in plain English

Arnav chose it on 30 Nov 2026: **"Real cash 3 months on"**.

1. **Go back to the end of each past month.** Take only what was known that day: the finished months up to it and the bank balance that evening.
2. **Make the forecast as it would have been made then.** The Base forecast, with exactly the rules of [section 11](rules.md#11-the-forecast-oq3-oq8-oq9-adr-0048-adr-0053): the growth windows, the caps, the starting values.
3. **Read its call for three months later:** the bank balance it expected at the end of the third month.
4. **Compare it with what the bank really held** at the end of that month.
5. **A hit** when the call was within 10% of the real balance (exactly 10% counts; worked in whole cents, never on a rounded percentage). When the bank held exactly nothing, only an exact call is a hit.

A month whose third month hasn't finished yet makes no call, and neither does one with under 6 complete months up to it ([ADR-0101](../decisions/ADR-0101-projection-spec-2-dec.md)). With 24 months loaded, that is 16 calls.

## Why this method

- **It shows from the first day.** The 24 months loaded at onboarding (S4) already hold every answer, so a new founder sees a real score at once.
- **It judges what came true.** Comparing each old call with today's call would only show how steady the calls were. Waiting for each "cash runs out in month X" to arrive would leave most young companies with no score for a year or more.
- **It is the founder's own data.** Every call and every answer is a number from their books, and each one leads to its rows (the drill-down, S8.7.2).

## The practice company

As of 19 November 2026, **16 of 16 calls hit**, for the months April 2025 to July 2026. (Before ADR-0101 it was 18 of 21: the three misses were calls made from one to three months of history, which are no longer made.) The answer key works each call out on its own and the engine matches every one to the cent (the golden test).

The sample company's tour (the Memory page) and the website show these saved calls, all 16. Until 23 December 2026 they showed a hand-written list of run-out months instead ("7 of 9 within a month"), which no forecast had called.

## What is saved

Per call, in the month it was made: the projected cash (`track_record_projected_cash`), the real cash three months on (`track_record_actual_cash`) and the hit (`track_record_hit`). On the as-of date: how many calls and how many hits (`track_record_calls`, `track_record_hits`). Each run works the whole record out again from its own data, so a correction in the books shows up in the next run.

## What it is not

- It is not the [back-test](backtest.md): that compares one forecast, made on one past day, month by month for six months, for Base, Best and Worst. The track record makes a call at every month-end and checks one number per call.
- It changes no other number. Base, Best and Worst today are worked out as before.
- Live calls are not stored separately: every saved run (S8.4) already keeps the forecast it made, and the replay uses the same rules on the same rows.
