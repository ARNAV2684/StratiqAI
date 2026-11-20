> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/README.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# All sprints, one page each

Back to the [master plan](../README.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md)

Split out on 20 Nov 2026 (Arnav): every sprint has its own page with, at the top:
- what it does, in simple words;
- where it stands today;
- its dependencies: which sprints it needs first, what it needs from outside, and which sprints need it.

Below that is the sprint's full plan, word for word: the goal, the demo, the chunks and the blocks.

**These pages are the source for each sprint.** The phase files (`01`–`07`) are now short index pages, and their originals are kept in `../archive/phase-files-2026-11-20/`. The walk goes in number order ([08](../08-how-we-work-sprint-by-sprint.md)); a sprint whose "needs first" aren't done is briefed, and Arnav decides whether to wait or skip ahead.

| Sprint | Name | Needs first | Needed by | Needs from outside |
|---|---|---|---|---|
| [S0](S00-home-base.md) | Home base | None | [S1](S01-skeleton-that-runs.md), [S5](S05-one-shape-for-data.md), [W1](W1-story-and-structure.md) | Arnav's "go". The owner, for the Stripe and Intuit accounts and the owner call. |
| [S1](S01-skeleton-that-runs.md) | Skeleton that runs | [S0](S00-home-base.md) | [S2](S02-the-frontend-nova-based-directed-by-arnav.md), [S3](S03-accounts-invites-and-the-admin-console.md) | None. |
| [S2](S02-the-frontend-nova-based-directed-by-arnav.md) | The frontend, Nova-based, directed by Arnav | [S1](S01-skeleton-that-runs.md) | [S4](S04-onboarding-and-billing.md), [S9](S09-dashboard-on-real-numbers.md), [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S12](S12-memory-that-compounds-the-hero.md), [W3](W3-launch-the-site.md) | Arnav's direction on every piece. The Nova frontend in `..\stratiqai-frontend\` as the input. |
| [S3](S03-accounts-invites-and-the-admin-console.md) | Accounts, invites and the admin console | [S1](S01-skeleton-that-runs.md) | [S4](S04-onboarding-and-billing.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md), [W2](W2-build-the-new-site.md) | A Resend account for real emails (S3.5). |
| [S4](S04-onboarding-and-billing.md) | Onboarding and billing | [S3](S03-accounts-invites-and-the-admin-console.md), [S2](S02-the-frontend-nova-based-directed-by-arnav.md) | [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S14](S14-hardening-and-trust.md) | A billing Stripe test account (S0.2.3). Plans and prices from the owner (DEC-16). |
| [S5](S05-one-shape-for-data.md) | One shape for data | [S0](S00-home-base.md) | [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S8](S08-engine-v1-one-set-of-numbers.md) | The owner's sign-off on the answer key. |
| [S6](S06-live-stripe.md) | Live Stripe | [S4](S04-onboarding-and-billing.md), [S5](S05-one-shape-for-data.md) | [S9](S09-dashboard-on-real-numbers.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md), [S16](S16-first-real-founder.md) | A Stripe platform account with Connect turned on (S0.2.2), from Arnav or the owner. |
| [S7](S07-live-quickbooks.md) | Live QuickBooks | [S4](S04-onboarding-and-billing.md), [S5](S05-one-shape-for-data.md) | [S9](S09-dashboard-on-real-numbers.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md), [S16](S16-first-real-founder.md) | The Intuit developer app and sandbox company (S0.2.4); Intuit's production approval for real companies (S0.2.5, needed by S16). |
| [S8](S08-engine-v1-one-set-of-numbers.md) | Engine v1: one set of numbers | [S5](S05-one-shape-for-data.md) | [S9](S09-dashboard-on-real-numbers.md), [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md) | None (it works on the practice company). |
| [S9](S09-dashboard-on-real-numbers.md) | Dashboard on real numbers | [S2](S02-the-frontend-nova-based-directed-by-arnav.md), [S8](S08-engine-v1-one-set-of-numbers.md) | [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S14](S14-hardening-and-trust.md), [S15](S15-staging-the-back-test-and-the-owners-test.md) | None. |
| [S10](S10-scenarios-and-financial-memory.md) | Scenarios and financial memory | [S8](S08-engine-v1-one-set-of-numbers.md), [S9](S09-dashboard-on-real-numbers.md) | [S11](S11-grounded-ai-cfo-chat.md), [S12](S12-memory-that-compounds-the-hero.md), [S14](S14-hardening-and-trust.md) | None. |
| [S11](S11-grounded-ai-cfo-chat.md) | Grounded AI CFO chat | [S8](S08-engine-v1-one-set-of-numbers.md) | [S12](S12-memory-that-compounds-the-hero.md), [S14](S14-hardening-and-trust.md) | An Anthropic API key. |
| [S12](S12-memory-that-compounds-the-hero.md) | Memory that compounds (the hero) | [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md) | [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md) | An embeddings provider (DEC-11, chosen in a spike here). |
| [S13](S13-watch-action-required-and-the-morning-email.md) | Watch: Action required and the morning email | [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S8](S08-engine-v1-one-set-of-numbers.md) | [S14](S14-hardening-and-trust.md) | Resend for email (set up in S3.5). |
| [S14](S14-hardening-and-trust.md) | Hardening and trust | [S3](S03-accounts-invites-and-the-admin-console.md), [S4](S04-onboarding-and-billing.md), [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S8](S08-engine-v1-one-set-of-numbers.md), [S9](S09-dashboard-on-real-numbers.md), [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S12](S12-memory-that-compounds-the-hero.md), [S13](S13-watch-action-required-and-the-morning-email.md) | [S15](S15-staging-the-back-test-and-the-owners-test.md) | The owner, for the legal pages (privacy, terms, subprocessors). |
| [S15](S15-staging-the-back-test-and-the-owners-test.md) | Staging, the back-test and the owner's test | [S14](S14-hardening-and-trust.md) | [S16](S16-first-real-founder.md), [W3](W3-launch-the-site.md) | The owner's time for his test. Staging accounts (cloud ownership, DEC-19). |
| [S16](S16-first-real-founder.md) | First real founder | [S15](S15-staging-the-back-test-and-the-owners-test.md) | None | Intuit's production approval; Stripe live access; a design partner. |
| [W1](W1-story-and-structure.md) | Story and structure | [S0](S00-home-base.md) | [W2](W2-build-the-new-site.md) | The owner, for the claims list and domains (DEC-17). |
| [W2](W2-build-the-new-site.md) | Build the new site | [W1](W1-story-and-structure.md), [S3](S03-accounts-invites-and-the-admin-console.md) | [W3](W3-launch-the-site.md) | The owner, for the legal pages. |
| [W3](W3-launch-the-site.md) | Launch the site | [W2](W2-build-the-new-site.md), [S2](S02-the-frontend-nova-based-directed-by-arnav.md) | None | The owner, for DNS access and final approval. |

## The dependency map

An arrow means "must come before". (GitHub draws this as a diagram.)

```mermaid
graph LR
  S0 --> S1
  S1 --> S2
  S1 --> S3
  S3 --> S4
  S2 --> S4
  S0 --> S5
  S4 --> S6
  S5 --> S6
  S4 --> S7
  S5 --> S7
  S5 --> S8
  S2 --> S9
  S8 --> S9
  S8 --> S10
  S9 --> S10
  S8 --> S11
  S10 --> S12
  S11 --> S12
  S6 --> S13
  S7 --> S13
  S8 --> S13
  S3 --> S14
  S4 --> S14
  S6 --> S14
  S7 --> S14
  S8 --> S14
  S9 --> S14
  S10 --> S14
  S11 --> S14
  S12 --> S14
  S13 --> S14
  S14 --> S15
  S15 --> S16
  S0 --> W1
  W1 --> W2
  S3 --> W2
  W2 --> W3
  S2 --> W3
```

**In words:**
- S0 → S1 → S2 (the frontend) and S3 (accounts).
- S3 and S2 → S4 (onboarding).
- S0 → S5 (data shape) → S8 (engine), which does **not** need live data.
- S4 and S5 → S6 and S7 (live Stripe and QuickBooks), which also wait on outside accounts.
- S2 and S8 → S9 (dashboard) → S10 (scenarios); S8 → S11 (Nova's answers); S10 and S11 → S12 (memory).
- S6, S7 and S8 → S13 (watch).
- Everything → S14 → S15 → S16.
- The website: W1 → W2 → W3, with W1 and W2 redone inside S2.

## Later (not V1): from the competitor study

Added 20 Nov 2026, when Arnav kept the competitor study and had it mapped into the sprints ("map everything"). The V1 parts are in each sprint's "From the competitor study" chunk: S2.6, S2.7, S4.6, S8.8, S9.6, S10.6, S11.8, S12.8, S13.5, S14.7, W1.4 and W2.5. These ideas are good but outside V1 today; the screenshots are in [`../research/competitor-screens/`](../research/competitor-screens/README.md).

| Idea | Seen at | Note |
|---|---|---|
| Slack and Teams alerts with buttons ("Show me", "Remind me at noon") | Nume | The first add after V1; the morning email (S13) comes first |
| An MCP server, so the founder's own Claude or ChatGPT can ask about their numbers | cfo.ai, Zeni, Digits, Puzzle, Fuelfinance | Cheap: reuses S11's read-only tools |
| Sharing a conversation with the accountant, @mentions, tasks priced in runway months | Nume | Grows from "Send to my accountant" |
| An entity switch and multi-entity numbers | Hey Finance, Nume | Matters for the Indian design partners |
| A "Where the money goes" flow chart (Sankey) | Nume | For Spending |
| "Do" actions with approval: find unused subscriptions, send payment reminders | Puzzle, Blaze | V1 only drafts; the founder sends |
| AI spend as cost of revenue, then margin per customer | Teardown bet 1 | ADR-0044's approved-mappings layer comes first |
| Bank feeds, Xero, payroll, CRM; a mobile app; a live share link and data room; an adviser plan; Google sign-in | cfo.ai, Nume, Digits, Pilot | Ordered by what design partners use |
