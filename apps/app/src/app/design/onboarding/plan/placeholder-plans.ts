/**
 * The plans and prices on the practice "Plan & card" step. THE one place to change them.
 *
 * MADE UP: the prices are placeholders until Arnav gives the real ones (24 Dec 2026: "fake numbers as of now i
 * will give you number"). Nobody is charged them, and they are on the practice pages only. The plan names are the
 * public website's (`apps/web/src/lib/plans.ts`), which shows no prices.
 */
export interface PlaceholderPlan {
  id: string;
  name: string;
  /** US dollars per company per month. */
  pricePerMonth: number;
  forWhom: string;
}

export const PLACEHOLDER_PLANS: readonly [PlaceholderPlan, ...PlaceholderPlan[]] = [
  {
    id: 'design-partner',
    name: 'Design Partner',
    pricePerMonth: 111,
    forWhom: 'Shape the product with our team.',
  },
  { id: 'early-bird', name: 'Early Bird', pricePerMonth: 222, forWhom: 'Join during early access.' },
  { id: 'standard', name: 'Standard', pricePerMonth: 333, forWhom: 'The regular plan.' },
];

export const EVERY_PLAN_INCLUDES = [
  'QuickBooks and Stripe, read-only',
  'Cash, runway, revenue and spending',
  'Nova, your AI CFO',
  'Your books read again every night',
] as const;
