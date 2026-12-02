> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/w3-s10-screens-chunk-e-test-it-yourself.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S10 chunk E · The what-if page: test it yourself

Back to [S10's page](S10-scenarios-and-financial-memory.md). Written 2 Dec 2026 by the `w3-s10-screens` stream.

Start the app (`pnpm dev` in `stratiqai-v1-s10e`), and leave Nova's live model switched off. Nothing on this page costs anything: every what-if is worked out on our own server, and nothing is saved.

**On the practice tour** (no sign-in needed): open <http://localhost:3000/design/app/lab>. If the numbers look blurred, press the eye button at the top to show them.

1. **Opens on a hire.** The page opens with 2 people at $15,000 each from March 2027. The card on the right says "Hire 2 from March 2027", with Money runs out **August 2027** and "Right now: November 2027".
2. **Any number of people.** Change "How many people" to **3**. Within a moment, "Nova's read" says "With 3 people from March 2027, your money lasts until **July 2027**. Right now it lasts until November 2027." The waterfall reads **13, −4, 9**.
3. **Any cost and month.** Set the cost to **10000** and the start month to **January 2027**. Nova's read says "…until **July 2027**" (9 months).
4. **More than one hire.** Press "Add another hire". A second line appears. Remove it with its ✕. Up to 5 lines can be added; then the button goes away.
5. **Growth sliders.** Drag "Revenue growth" to the right. The dashed "Custom (your what-if)" line on the chart moves up, and the cases table's Custom row changes. "Back to Base" puts it back, and the line under it says "Follows Base (+0.5%)".
6. **Caps.** Move the first-year cap. Its line says "Standard is 20%", with "Back to standard".
7. **The waterfall shows each step.** With a growth change, a cap change and a hire together, the waterfall reads Today → Growth → Caps → Hires → Result.
8. **Limits hold.** Type **60** people. A red line says "Hire line 1: 1 to 50 people." and the last good answer stays on screen.
9. **Start again.** "Start again from Base" clears everything. The Custom row matches Base (November 2027, 13 months).
10. **The cases explained.** Under the cases table: Base "Your growth over your last 6 months, carried forward. Revenue +0.5% a month, costs −1.3%." Best and Worst each have their own line and rates.
11. **Custom stays on this chart.** The line "Custom shows on this chart only…" sits under the chart key. Open Command Center: every card is the same as before you touched the what-if.
12. **No "Ask Nova about this".** The button is gone until Nova can answer what-ifs (your choice, 2 Dec).
13. **Saving isn't here yet.** "Save decision to Memory" with a reason says saving comes in the next piece, and nothing is saved (chunk F).
14. **Hide numbers.** Press the eye button. Every figure on the page blurs, including the inputs.

**On your own company** (signed in):

15. Open **Decision Lab** from the menu. The page works on your company's own numbers: Base, Best and Worst are your saved ones, and a hire moves the Custom line. A company with no complete month yet sees "A what-if starts from your forecast…".
