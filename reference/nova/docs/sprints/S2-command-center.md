# S2 — Command Center (the vision sketch, built)

**Objective:** the founder lands, Nova briefs them on the state of the company in plain English, and every panel from the sketch is there and alive.

## Layout (from the sketch)
```
[ top command bar: "Ask Nova anything…" ]
[ HERO: months-of-money-left chart (wavy line) ]  [ Nova + plain-English read-out ]
[ Previous month ]   [ In vs Out bar chart ]   [ Current budget ]
[ Vital signs strip: pinned metrics ]
```

## Scope
- A greeting with today's one-line verdict
- Hero 24-month chart:
  - Base / Best / Worst switch (the demo's "Change scenario")
  - today and cash-out markers
  - history drawn solid, projection drawn dashed
- **Previous month:** money in, money out, and the 3 biggest changes, in plain English
- **In vs Out:** 12 months of bars with plain-English hover
- **Current budget:** budget vs spent by category, with over/under chips
- **Vital signs:** pinned metrics plus a "Pin metrics" modal (the demo's "Change metrics")
- The morning briefing auto-plays once, with Nova flying to each panel
- A board report button

## Acceptance checks
- [x] Matches the sketch at 1440px and stacks on tablet/mobile
- [x] The scenario switch changes the chart and Nova's line
- [x] Pinning changes the strip
- [x] The briefing visits every panel

## Result
**Done.** The sketch layout is built: command bar → hero runway chart (Tough / Expected / Strong, seed marker, today line, cash-out dot) + an "In plain English" panel with a **Default alive?** card → Last month · In vs Out · Current budget → Vital signs with a Pin metrics modal. The 6-step morning briefing visits every panel and ends with the hire question as a call to action. Verified at 1440 px and 390 px.
