# ADR-0116 · Plan and card come after the first look

- **Status:** Proposed. It becomes Accepted only on Arnav's word in chat, quoted here.
- **Date:** 24 Dec 2026
- **Plan:** S4.3 (billing), design only
- **Related:** amends [ADR-0030](ADR-0030-plans-and-prices.md) (a card is optional at onboarding)

## Context

ADR-0030 made the card optional. Anshuman has since asked for card details during onboarding. Arnav asked for a design with made-up numbers first (24 Dec 2026): "designing a pricing and card step in onboarding with fake numbers as of now i will give you number".

## Decision

Arnav saw the step running on 24 Dec 2026 and chose, from multiple choice:

- **The look:** "Keep this look". Three plans side by side, the card details below, on one page.
- **The place:** "After First look". The founder sees their own cash and runway first; plan and card is the last step.
- **The card:** "Skip for now, required later". "Add a card later" shows until charging starts. Then the card is required.

Only the practice onboarding has the step (`/design/onboarding/plan`). Its prices are made up and sit in one file.

## Recommended for the real step

- **The card boxes are Stripe's own,** shown inside Stripe's frame. A card number never reaches our server, our database or our logs, which also keeps the card industry's security rules (PCI) small for us.
- They use the billing Stripe account, never the founder's own Stripe connection (the two Stripes never mix).

## Consequences

- The step comes after the numbers, so some founders will reach them and leave without a card. Until charging starts that is allowed.
- Someone must decide what happens to a founder without a card on the day charging starts.

## Still open

- The real plans and prices (Arnav will give them).
- The billing Stripe account, and the real step (S4.3).
