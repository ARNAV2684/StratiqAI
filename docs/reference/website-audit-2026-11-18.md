# Website audit: stratiqai.ai (18 Nov 2026)

Back to the [reference index](README.md).

What the current marketing site is and what is wrong with it, as found on 18 Nov 2026. This is the "What the current site is" section of the website lane in the master plan (`07-website-lane.md`), kept here as its own page. The site was built by an earlier contractor on Framer; it is reference only and is not touched. The work that follows from this audit is in sprints W1–W3 of the [plan](../plan/07-website-lane.md).

## Platform

Framer. `stratiqai.ai` redirects to `www.stratiqai.ai`.

## Pages

Home, Platform, Pricing, Blog, Get Early Access, Privacy, Terms and Cookie policy.

Two links lead off the site:

- "Interactive Demo" goes to `demo.stratiqai.ai`.
- "Meet your AI CFO (Concept Preview)" goes to `cfodemo.stratiqai.ai`.

## Home page, in order

1. Hero: "Your Company's Financial Memory. Always On."
2. Startup-programme logos.
3. Three steps: 01 Connects, 02 the memory section, 03 Warns.
4. "Why we exist" stats (21% / 90% / 29%).
5. Founder credentials and press logos.
6. Waitlist banner ("Join 50+ founders").
7. Footer: NeuraCraft LLC, Chicago.
8. A chat guide bot.

## Get Early Access page

| Plan | Price | Spots shown |
|---|---|---|
| Design Partner | $260 a month | 2 of 5 |
| Early Bird | $280 a month | 18 of 25 |
| Standard | $400 a month | — |

Form fields: name, work email, company, stage, how they heard, biggest challenge, and interest in a non-binding LOI.

## Problems to fix

1. **Out of date.** "V1 launches August 2026" and "sign before November 2026".
2. **Contradiction.** SOC 2 Type II is "Q3 2026" in the stack list and "Q3 2027" in the compliance section.
3. **Promises beyond V1.** Plaid bank feeds, Google Sheets, Excel, Risk Radar, a 3-statement modeller and a "Cash Flow Agent". V1 is QuickBooks + Stripe, and Risk Radar is explicitly out.
4. **Wrong stack.** The Platform page lists the old vendor's stack (NestJS, AWS, Auth0, Casbin, LangChain, OpenAI), which the rebuild does not use.
5. **Demo links.** Both demos are concept previews and are not connected to the real product.

## Existing URLs to keep or redirect

From the plan's URL block (W1.2.3): `/platform`, `/pricing`, `/blog/*`, `/getearlyaccess`, `/privacypolicy`, `/termsofservice`, `/cookiepolicy`.

## What this feeds

- The claims audit (W1.1.2) and the owner's review of it (W1.1.3): integrations, SOC 2 dates, "50+ founders", launch dates, Risk Radar, and the stats with their sources.
- Question 7 for the owner's call on 20 Nov: which website claims to drop or fix.
- DEC-16 (plans and prices) and DEC-17 (domains and DNS).
