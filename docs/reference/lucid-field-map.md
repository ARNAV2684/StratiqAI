# Lucid: StratiqAI V1 Field Map

Back to the [reference index](README.md).

The diagrams drawn during the audit and the first V1 planning (11–14 Nov 2026) live in one Lucid document.

- **Link:** https://lucid.app/lucidchart/a802a8a9-174d-4596-b3fb-0cf1677a1497/edit
- **Size:** 15 pages (as recorded in the master plan, section 15).
- **Standing:** reference only. It shows the thinking of 11–14 Nov, before the decisions of 18 Nov. Where it and the plan differ, the plan wins.

## Page list

**The page list could not be exported from Lucid in this session** (Lucid was not opened). The list below is pieced together from the track notes of 11–14 Nov and adds up to 15. Treat the names as approximate until someone checks them against the document.

| # | Page (from the notes) | Drawn | Note |
|---|---|---|---|
| 1 | 0 · Context diagram | 11 Nov | Audit set |
| 2 | 1 · Target architecture and status | 11 Nov | Audit set |
| 3 | 2 · What is built today | 11 Nov | Audit set; describes the POC |
| 4 | 3 · Northstar money flow | 11 Nov | Audit set |
| 5 | 4 · How the engine makes a number | 11 Nov | Audit set |
| 6 | 5 · V1 target data flow | 11 Nov | Retitled as superseded on 14 Nov |
| 7 | 6 · Suggested route to V1 | 11 Nov | Retitled as superseded on 14 Nov |
| 8 | V1-0 | 11 Nov, redrawn 14 Nov | Level 0 of the V1 Build Plan |
| 9 | V1-1 | 11 Nov, redrawn 14 Nov | Level 1: eight jobs (P1–P8) and eight stores (D1–D8) |
| 10 | V1-2A | 11 Nov, redrawn 14 Nov | Level 2 |
| 11 | V1-2B | 11 Nov, redrawn 14 Nov | Level 2 |
| 12 | V1-2C | 11 Nov, redrawn 14 Nov | Level 2 |
| 13 | V1-2D | 11 Nov, redrawn 14 Nov | Level 2 |
| 14 | V1-2E | New on 14 Nov | Level 2: Watch (checks, Action required, daily email) |
| 15 | V1-3 | 11 Nov, redrawn 14 Nov | The goal ladder |

## What is out of date

The document was last redrawn on 14 Nov. Since then:

| In the Lucid document | Now (master plan, 18 Nov) |
|---|---|
| **Auth0** for sign-in | Supabase for data and sign-in (L10). Invite link; the client sets their own password (L5) |
| **A pasted read-only Stripe key** (owner's Q15) | One-click Stripe in V1 (L6); the method is decided by spike S0.5.1 (DEC-08) |
| **Nova screens** as the V1 front end | The Nova front end is a version-1 reference only; the app gets a new design (L12). **Replaced on 20 Nov 2026 by L15:** Nova is the base of the app after all ([ADR-0035](../decisions/ADR-0035-nova-is-the-base-of-the-app.md)), so on this point the Lucid document is right again |
| AWS hosting carried over from the POC | Vercel for hosting, local first (L10) |

**Missing altogether:** there is no page for onboarding, billing or the admin console. The customer flow locked on 18 Nov (website → contact → team closes → invite link → onboarding → one-click connectors → dashboard, L3) is not drawn, and neither is the rule that billing Stripe and data Stripe are fully separate (L7).

Still broadly right: raw copy plus cleaned copy, the metric source map as the gate, saved engine runs, memory and the Custom scenario, the grounded chat, and the Watch page.

## Related links

- V1 Build Plan v2, which these pages illustrate: https://claude.ai/artifact/D2CLMfEM42mq3rAYHhqCij (see [v1-deliverables.md](v1-deliverables.md)).
- Seven older single-diagram Lucid documents were retired on 11 Nov in favour of this one. Two sit in a Lucid folder named "StratiqAI old diagrams (delete me)"; the other five were to be deleted by hand. Their links are in the Track 5 notes on Arnav's laptop and are not repeated here.

## To do

When the architecture docs in `docs/architecture/` are written, they replace this document as the current picture. Either redraw the Lucid pages to match or mark the whole document as historical.
