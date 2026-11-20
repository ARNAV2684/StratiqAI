> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/07-website-lane.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Website lane · The main website (W1, W2, W3)

Back to the [master plan](README.md) · [all sprints](sprints/README.md)

> **Since 20 Nov 2026 every sprint has its own page** in [`sprints/`](sprints/README.md), with what it does in simple words, where it stands and its dependencies. This page is now an index. The original is kept in [`archive/phase-files-2026-11-20/07-website-lane.md`](archive/phase-files-2026-11-20/07-website-lane.md).

> **Frontend reset (Arnav, 20 Nov 2026):** the site built in W1 and W2 (`apps/web`) is kept but not approved as it is. Arnav opens each page in S2.1.8 and directs it; the restyle and rewrite happen in S2.4, in Nova's look. W1 and W2 reopen for this; nothing is deleted. W3 (launch) waits for that.

This lane is §1, frontend only. It runs alongside the app sprints from week 2. Its one backend need, the lead form, is built by §3 in S3.3.

### What the current site is (audit, 18 Nov 2026)

- **Platform:** Framer (stratiqai.ai redirects to www).
- **Pages:** Home, Platform, Pricing, Blog, Get Early Access, Privacy, Terms and Cookie policy. "Interactive Demo" goes to demo.stratiqai.ai; "Meet your AI CFO (Concept Preview)" goes to cfodemo.stratiqai.ai.
- **Home, in order:**
  1. Hero: "Your Company's Financial Memory. Always On."
  2. Startup-programme logos.
  3. Three steps: 01 Connects, 02 the memory section, 03 Warns.
  4. "Why we exist" stats (21% / 90% / 29%).
  5. Founder credentials and press logos.
  6. Waitlist banner ("Join 50+ founders").
  7. Footer: NeuraCraft LLC, Chicago.
  8. A chat guide bot.
- **Get Early Access:** Design Partner $260/mo (2 of 5 spots), Early Bird $280/mo (18 of 25), Standard $400/mo. Form fields: name, work email, company, stage, how they heard, biggest challenge, interest in a non-binding LOI.
- **Problems to fix:**
  1. **Out of date:** "V1 launches August 2026"; "sign before November 2026".
  2. **Contradiction:** SOC 2 Type II "Q3 2026" in the stack list and "Q3 2027" in the compliance section.
  3. **Promises beyond V1:** Plaid bank feeds, Google Sheets, Excel, Risk Radar, a 3-statement modeller, a "Cash Flow Agent". V1 is QuickBooks + Stripe, and Risk Radar is explicitly out.
  4. **Wrong stack:** the Platform page lists the old vendor's stack (NestJS, AWS, Auth0, Casbin, LangChain, OpenAI), which the rebuild doesn't use.
  5. **Demo links:** both demos are concept previews and are not connected to the real product.

## Sprints in this phase

- [W1 · Story and structure](sprints/W1-story-and-structure.md): The website's story: a site map, the message and wireframes that are honest about what V1 does.
- [W2 · Build the new site](sprints/W2-build-the-new-site.md): Build the website in code; its early-access form sends leads straight to the admin console.
- [W3 · Launch the site](sprints/W3-launch-the-site.md): Launch the website on the real domain, retire the old Framer site, and keep every old link and search ranking working.
