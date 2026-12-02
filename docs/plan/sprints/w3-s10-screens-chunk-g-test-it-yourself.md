> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/w3-s10-screens-chunk-g-test-it-yourself.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S10 chunk G · S10's road, end to end: test it yourself

Back to [S10's page](S10-scenarios-and-financial-memory.md). Written 2 Dec 2026 by the `w3-s10-screens` stream.

Chunk G's browser test (`e2e/s10-what-if-journey.spec.ts`) walks this same road on CI's throwaway database. It stays off until browser tests return to CI (Arnav, 2 Dec 2026: "Ready for CI, off for now (Recommended)"), so this list is the check for now.

Start the app (`pnpm dev`), and leave Nova's live model switched off. Nothing here is charged. **A save is permanent:** a saved version, its run and its history entry are never changed or deleted. Sign in as the owner or an admin of **Sandbox Co**, never a real founder's company. If Sandbox Co already has saved versions (from chunk F's list), the numbers below are one higher each time: read "version 1" as the next free number.

**With a hire:**

1. Open **Command Center** and note the headline ("Your money lasts until …") and the line under it (Base's months, Worst's month).
2. Open **Decision Lab**. Set the hire to **3 people at $15,000 a month each**. Within a second the card, the chart's Custom line and Nova's read change, and the waterfall shows a **Hires** step. Nothing is saved yet: **Saved versions** still lists what it did before.
3. Type a reason ("Hiring three engineers if the seed closes") and press **Save this what-if**. Within a few seconds it says **"Saved as version 1."**, followed by Nova's prediction.
4. **Saved versions** lists version 1, marked **In use**, with your name, today's date and your reason.
5. Open **Memory**. **Your decisions** starts with "Saved what-if version 1", with your reason.
6. Open **Command Center**. The headline and the line under it are exactly as in step 1. The hire shows on the what-if chart only.

**Without a hire:**

7. Open **Decision Lab**. The editor opens on version 1 (3 people). Press **Remove hire 1**, then move **Revenue growth, a month** to **+5%**. The waterfall loses its Hires step.
8. Type a reason ("No hires; push revenue growth instead") and save. It says **"Saved as version 2."**
9. **Saved versions** lists version 2 (In use) above version 1. Tick both: **Version 1 and version 2, side by side** appears.
10. Open **Memory**. "Saved what-if version 2" comes first, with your reason and "Changed …" naming revenue growth and hires. "Saved what-if version 1" is under it. **What-ifs saved** shows the same two; **Alerts dismissed** says "No alerts dismissed yet." (unless Sandbox Co has dismissed one).
11. Open **Command Center**. The headline and its line are still exactly as in step 1.

**Optional, reading only:** in the Supabase dashboard (project StratiqAI), table `engine_runs` filtered to Sandbox Co shows one new run per save, newest first, each with trigger `custom_saved` and status `succeeded`.
