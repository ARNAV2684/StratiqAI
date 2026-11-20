> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/W2-build-the-new-site.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# W2 · Build the new site

[Master plan](../README.md) · [All sprints](README.md) · previous: [W1](W1-story-and-structure.md) · next: [W3](W3-launch-the-site.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Build the website in code; its early-access form sends leads straight to the admin console.

## Where it stands (20 Nov 2026)

Built locally (`apps/web`). Reopened by the frontend reset: restyled and rewritten in S2.4, page by page, as Arnav directs. Nothing deleted.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [W1](W1-story-and-structure.md), [S3](S03-accounts-invites-and-the-admin-console.md) |
| **Needs from outside** | The owner, for the legal pages. |
| **Sprints that need this one** | [W3](W3-launch-the-site.md) |
| **Note** | Needs S3.3's lead API (done). |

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

**Goal:** the new website is built locally in the repo, and its early-access form writes leads straight into the admin console.

**Done when (demo):**
- Every page from W1 is built in `apps/web` with content in place.
- A form submission appears in the admin console and in the team inbox.
- Speed and accessibility checks pass.
- The blog has been migrated.

**Sections:** §1, with §3 for the form API. **Depends on:** W1; S3.3 for `/api/leads`.

### W2.1 · Pages

| ID | Block | Done when |
|---|---|---|
| W2.1.1 | `FE` Layout, navigation, footer (legal entity, links) | Built |
| W2.1.2 | `FE` Home | Built from the approved wireframe |
| W2.1.3 | `FE` How it works and Product (only what V1 does; later items clearly marked) | Built |
| W2.1.4 | `FE` Security page (the real controls from S14, written plainly) | Built |
| W2.1.5 | `FE` Pricing (from DEC-16) and About | Built |
| W2.1.6 | `FE` Legal pages, updated with the owner (S14.4.4) | Built |

### W2.2 · Early-access form

| ID | Block | Done when |
|---|---|---|
| W2.2.1 | `FE` Form using the lead contract from S3.3.4 (fields agreed in W1) | Built |
| W2.2.2 | `FE` Validation, bot protection, a friendly success and error state | Built |
| W2.2.3 | `TEST` End to end: submit → lead in the admin console → team email → auto-reply | Playwright green |

### W2.3 · Blog

| ID | Block | Done when |
|---|---|---|
| W2.3.1 | Export the existing Framer blog posts | Posts saved as markdown |
| W2.3.2 | `FE` Blog list and post pages; old post URLs redirect | Built |

### W2.4 · Quality

| ID | Block | Done when |
|---|---|---|
| W2.4.1 | `TEST` Speed and accessibility checks on every page | Scores meet the budget written in W1 |
| W2.4.2 | `FE` Social share images and metadata | Previews look right |
| W2.4.3 | `FE` Privacy-friendly analytics and a cookie notice that matches the cookie policy | Works |

### W2.5 · From the competitor study

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| W2.5.1 | `FE` `demo.stratiqai.ai`: the app in a demo mode on the practice company's mock run. "See Nova on a sample company" on Home and Product; "Take the tour" or "Explore myself" (Digits 03). Needs S2.2.6 | Opens without sign-up; no real company's data can be reached from it |
| W2.5.2 | `FE` A page written for AI assistants, with plain facts about what V1 does (cfo.ai and Digits have one) | Published; every line passes the claims audit |
| W2.5.3 | `TEST` No ad pixels on the site (Nume and Puzzle load 6–8; cfo.ai's homepage loads none); extends W2.4.3 | A network check on every page |
