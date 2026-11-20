> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/W1-story-and-structure.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# W1 · Story and structure

[Master plan](../README.md) · [All sprints](README.md) · previous: [S16](S16-first-real-founder.md) · next: [W2](W2-build-the-new-site.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

The website's story: a site map, the message and wireframes that are honest about what V1 does.

## Where it stands (20 Nov 2026)

Built as a working baseline in the overnight run and stabilization. Reopened by the frontend reset: Arnav directs each page in S2.1.8.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S0](S00-home-base.md) |
| **Needs from outside** | The owner, for the claims list and domains (DEC-17). |
| **Sprints that need this one** | [W2](W2-build-the-new-site.md) |
| **Note** | Its rework happens inside S2 (S2.1.8, S2.4). |

## Background (from Website lane · The main website (W1, W2, W3))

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

## The plan: goal, demo, chunks and blocks

**Goal:** a new site map, message and wireframes, approved by you (and shown to the owner), that are honest about what V1 does.

**Done when (demo):**
- The site map, home-page story and wireframes for every page are approved.
- DEC-04 (code or Framer) and DEC-17 (domains) are decided.
- The list of claims to remove or change has been agreed with the owner.

**Sections:** §1. **Depends on:** S0.

### W1.1 · Message

| ID | Block | Done when |
|---|---|---|
| W1.1.1 | `DOC` Message hierarchy: the owner's customer line ("companies with CFO-level complexity and no full-time finance leader") and pitch ("continuous AI finance that remembers the why behind every decision") | `docs/website/message.md` |
| W1.1.2 | `DOC` Claims audit: keep, change or drop each claim (integrations, SOC 2 dates, "50+ founders", launch dates, Risk Radar, stats with sources) | Table approved |
| W1.1.3 | `OWNER` Owner reviews the claims list | Agreed |
| W1.1.4 | `DOC` Tone: plain English first, confident and calm, no hype words | Short guide |

### W1.2 · Structure

| ID | Block | Done when |
|---|---|---|
| W1.2.1 | `DEC` DEC-04: rebuild in code (recommended) or redesign in Framer | ADR |
| W1.2.2 | `DOC` Site map: Home, How it works, Product, Security, Pricing, About, Blog, Get early access / Contact, Legal | Approved |
| W1.2.3 | `DOC` URL plan: keep or redirect today's URLs (`/platform`, `/pricing`, `/blog/*`, `/getearlyaccess`, `/privacypolicy`, `/termsofservice`, `/cookiepolicy`) | Redirect table |
| W1.2.4 | `DEC` `OWNER` DEC-17: stratiqai.ai for the site, app.stratiqai.ai for the app; who controls DNS | ADR |

### W1.3 · Wireframes and look

| ID | Block | Done when |
|---|---|---|
| W1.3.1 | `FE` Home wireframe: hero, the problem, how it works (connect → numbers → AI CFO that remembers), product glimpses, trust (security, data handling), pricing teaser, early-access call to action | Approved |
| W1.3.2 | `FE` Wireframes for the other pages | Approved |
| W1.3.3 | `FE` Visual direction shared with the app's design system (S2) so the site and app feel like one home | Approved |
| W1.3.4 | `DOC` SEO baseline: page titles, descriptions, social images, the analytics plan (DEC-13) | Written |

### W1.4 · From the competitor study: the words

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). The website's look for these sections is in S2.7. Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md) and Part 3 of [`../research/stratiqai-competitor-analysis.md`](../research/stratiqai-competitor-analysis.md).

| ID | Block | Done when |
|---|---|---|
| W1.4.1 | `DEC` **Positioning: decided 20 Nov, A** (Arnav chose "A: non-finance founders (Recommended)"; L18): "The AI CFO for founders who don't speak finance. It remembers why you decided, and shows how often it was right." B (AI startups) and C were not chosen | Written in `docs/website/message.md` |
| W1.4.2 | `DOC` Copy for: the three-way strip; "Nova is not ChatGPT" (the honest version: read-only access, code does the maths, every number traced, remembers why, shows how often it was right); "Same answer, every time"; the read-only promise | Each line passes the claims audit (W1.1.2) |
| W1.4.3 | `DOC` The Home wireframe gains the problem story, the chaptered demo, the three-way strip, the trust pair (same answer + read-only) and early access in the hero; extends W1.3.1 | Approved by Arnav |
| W1.4.4 | `DOC` Lead with "why" and the track record, not "memory" alone, because Nume already has a Memory item | In the message hierarchy |
| W1.4.5 | `DOC` Claims we may not make yet: proof numbers, ratings, customer counts, "ready in N minutes", SOC 2 (E19). Each one unlocks only when it's measured (e.g. S4.6.3) | In the claims table |
