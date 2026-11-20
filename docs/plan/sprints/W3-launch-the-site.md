> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/W3-launch-the-site.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# W3 · Launch the site

[Master plan](../README.md) · [All sprints](README.md) · previous: [W2](W2-build-the-new-site.md) · next: — · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Launch the website on the real domain, retire the old Framer site, and keep every old link and search ranking working.

## Where it stands (20 Nov 2026)

Not started; a checklist is prepared.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [W2](W2-build-the-new-site.md), [S2](S02-the-frontend-nova-based-directed-by-arnav.md) |
| **Needs from outside** | The owner, for DNS access and final approval. |
| **Sprints that need this one** | None |
| **Note** | Ideally after S15 or S16, so the site's claims match a working product. |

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
