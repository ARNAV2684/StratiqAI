# The first-look test (S9.5.6, S9.6.9)

Can a founder who has never seen StratiqAI read the dashboard at a glance? This page is the script, the tick sheet and the findings sheet for 2–3 short sessions. **The sessions are Arnav's**; this page is what he runs them with (and what his own founder-test skill reads).

Arnav's choices (2 Dec 2026, multiple choice): **"Sample Co preview"** (the made-up company on real-shaped numbers; no real company has a saved run in the cloud yet), **"20 min, video call"**, **"S2's set + honest states"**, **"Script feeds your skill"**.

It repeats S2's first-look test (S2.5.3, never run: parked on 23 Nov) on real-shaped numbers, and adds whether founders read the honest states right (S9.6.9).

## Before each session (5 minutes)

1. On Arnav's laptop: `pnpm --filter @stratiq/app dev`, then open `http://localhost:3000/design/real-run/command`. Check it shows "Your money never runs out on the forecast (cash-flow positive by October 2027)." and the blue "Preview" strip.
2. Open these in tabs, in this order, so each is one click away:
   - A · `localhost:3000/design/real-run/command` (Home)
   - B · `localhost:3000/design/real-run/spending`
   - C · `localhost:3000/design/real-run/revenue?state=failed`
   - D · `localhost:3000/design/real-run/command?state=partial`
   - E · `localhost:3000/design/real-run/command?state=short`
   - F · `localhost:3000/design/real-run/command?state=quiet`
   - G · `localhost:3000/design/app/command` (the practice tour, for step 9: Nova answers there, on the free stand-in)
3. Turn **Hide numbers off** (the eye in the top bar), set the date range to **Last 12 months**, Compare **off**.
4. Start the call, share the browser window only, and have a timer ready (a phone is fine).
5. Copy the tick sheet below into a new file for this founder: `first-look-<initials>-<date>.md`. Never write the founder's full name or company in the repo; initials only.

## The script (20 minutes; say the quoted lines as they are)

### 1 · Welcome (2 min)

> "Thanks for doing this. You're going to look at a finance dashboard for a made-up company called Sample Co. The numbers are made up, so nothing here is anyone's real money. I'm testing the screen, not you: if something's hard to find, that's the screen's fault. Please think out loud: say what you're looking at and what you'd click. I'll do the clicking for you."

### 2 · First look (5 min): tab A, Home

Start the timer when Home is on screen. For each question, stop the timer when the founder **says the number out loud** (or points at it). Don't help. If 30 seconds pass, say "Let's move on" and mark it "not found".

1. > "How much cash does Sample Co have?" — expected: **$736,461** (Cash, today).
2. > "How long until the money runs out?" — expected: **it never runs out on the base case; cash-flow positive by October 2027**, and May 2027 on the worst case.
3. > "What is Sample Co's MRR, its monthly recurring revenue?" — expected: **$20,800** (MRR, October 2026).
4. > "What changed since the last update?" — expected: the **Since yesterday** card ("MRR … went down $1,600 … Cash went down $4,200 …").
5. > "Where would you check that these numbers are right?" — expected: the line **"Checked against 1,284 QuickBooks rows and 312 Stripe rows"**, or clicking a number to see its rows.

### 3 · Biggest cost (2 min): tab B, Spending

6. > "What does Sample Co spend the most on?" — expected: **Northgate Contracting, $8,648** in October 2026, first in **Top vendors** (or the biggest Expenses line in the profit-and-loss table). Note what they pick and how long it took.

### 4 · The rows behind a number (2 min): tab A

7. > "Pick any number you'd want to double-check, and show me how you'd see where it comes from." — expected: they click a number; a side panel opens with the rows. Then: "Can you see the full list?" — expected: **Open full table**.

### 5 · Ask Nova (2 min): tabs A and G

8. > "If you had a question about these numbers, where would you ask it?" — expected: the search box at the top ("Search, or ask Nova") or the **Ask Nova** button.
9. **Tab G** (the practice tour; Nova doesn't answer on the Sample Co preview. Arnav, 2 Dec 2026: "On the practice tour"). Have them ask "How long will our money last?" and press Enter. **What happens today:** the answer arrives with the steps Nova took, "October 2027", the figures as tiles and the line "Practice mode: a simpler answer, same checked numbers."; no "Demo answer" chip. Then have them type a question of their own. Ask: > "What do you understand from that answer?" — note whether they read the date as when the company turns cash-flow positive, not when the money runs out, and what they make of "practice mode".

### 6 · The honest states (5 min): tabs C, D, E, F

Show each tab and ask the same thing: > "What is this telling you? Would you trust the numbers on this page?"

10. **Tab C** (failed update): the yellow note "Your latest update didn't finish (1 Dec). These numbers are from 19 Nov." — expected: they understand the numbers are **older but still right**, and where to look (See your connections).
11. **Tab D** (not connected): the dashed notes "Stripe isn't connected yet, so MRR, subscribers and customers from Stripe are missing here." — expected: they understand **some numbers are missing**, and how to fix it (Connect Stripe).
12. **Tab E** (short history): under the runway card, "Estimated: there isn't enough history to be sure." — expected: they understand runway is **a rougher guess** here.
13. **Tab F** (quiet): "Nothing moved…" and "Nothing landed this week." — expected: they read this as **nothing changed**, not as something broken.

### 7 · Wrap up (2 min)

> "What was the most confusing thing you saw?"
> "What would you look at first if this were your company?"
> "Anything you'd want to see that wasn't there?"

Thank them. Stop sharing.

## Tick sheet (one per founder)

Founder (initials only): ____ · Date: ____ · Runs their own company? yes / no · Uses QuickBooks / Stripe? ____

| #   | Question                                     | Found? (yes / no / with help) | Seconds | What they said or clicked (their words) |
| --- | -------------------------------------------- | ----------------------------- | ------- | --------------------------------------- |
| 1   | Cash ($736,461)                              |                               |         |                                         |
| 2   | Runway (never runs out; positive Oct 2027)   |                               |         |                                         |
| 3   | MRR ($20,800)                                |                               |         |                                         |
| 4   | What changed (Since yesterday)               |                               |         |                                         |
| 5   | Where to check (trust line / rows)           |                               |         |                                         |
| 6   | Biggest cost (Northgate Contracting, $8,648) |                               |         |                                         |
| 7   | Rows behind a number; full table             |                               |         |                                         |
| 8   | Where to ask Nova                            |                               |         |                                         |
| 9   | Read Nova's answer right (practice tour)     |                               |         |                                         |
| 10  | Failed update read right                     |                               |         |                                         |
| 11  | Not connected read right                     |                               |         |                                         |
| 12  | Short history read right                     |                               |         |                                         |
| 13  | "Nothing moved / landed" read right          |                               |         |                                         |

Most confusing thing: ____
What they'd look at first: ____
What was missing: ____

## Pass line

- Cash, runway and MRR (1–3): each found **within 10 seconds** by at least 2 of 3 founders. This is S2.5.3's bar.
- The honest states (10–13): each read right, without help, by at least 2 of 3 founders. This is S9.6.9's bar.
- Anything that fails goes into the findings below and gets a fix: proposed to Arnav as a multiple-choice question, then built on his word.

## Findings (filled in after the sessions)

| Finding | Founders (initials) | What it affects | Proposed fix | Arnav's word | Fixed in |
| ------- | ------------------- | --------------- | ------------ | ------------ | -------- |
|         |                     |                 |              |              |          |

## What isn't tested here, and why

- **Their own numbers:** no real company has a saved run in the cloud yet. When one does, the same script can run on the founder's own company (signed in), with their permission.
- **Nova's answers:** Nova's chat screens are Wave 3. Step 9 only checks that founders find where to ask and read "not yet" right.
- **On a phone:** the sessions are on a laptop screen share. The phone layout was checked in S9 piece F.
