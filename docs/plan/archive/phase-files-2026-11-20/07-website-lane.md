> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/07-website-lane.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Website lane · The main website (W1, W2, W3)

Back to the [master plan](README.md).

> **Frontend reset (Arnav, 20 Nov 2026):** the site built in W1 and W2 (`apps/web`) is kept but not approved as it is. Arnav opens each page in S2.1.8 and directs it; the restyle and rewrite happen in S2.4, in Nova's look. W1 and W2 reopen for this; nothing is deleted. W3 (launch) waits for that.

This lane is §1, frontend only. It runs alongside the app sprints from week 2. Its one backend need, the lead form, is built by §3 in S3.3.

## What the current site is (audit, 18 Nov 2026)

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

---

## W1 · Story and structure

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

---

## W2 · Build the new site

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

---

## W3 · Launch the site

**Goal:** the new site is live on the domain, the old Framer site is retired, and links and search ranking are kept.

**Done when (demo):**
- The new site serves stratiqai.ai.
- Every old URL redirects correctly.
- Forms work in production.
- The Framer site has been archived (not deleted until you say).

**Sections:** §1, main session. **Depends on:** W2; owner access to DNS; ideally S15/S16, so the site's claims match a working product.

### W3.1 · Launch steps

| ID | Block | Done when |
|---|---|---|
| W3.1.1 | `OWNER` Approval of the final site | Approved |
| W3.1.2 | Deploy to production on Vercel; verify the domain | Live on a preview domain first |
| W3.1.3 | `OWNER` DNS switch from Framer to Vercel (scheduled, with a rollback plan) | Live on stratiqai.ai |
| W3.1.4 | Redirects checked; search console updated; sitemap submitted | No broken links |
| W3.1.5 | Old Framer site archived (kept until you decide) | Archived |
| W3.1.6 | `DOC` Website runbook: how to edit pages and posts, deploy and roll back | `docs/runbooks/website.md` |
