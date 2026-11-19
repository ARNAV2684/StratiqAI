/**
 * Plans and prices, kept as data so a change is one edit here.
 *
 * PROVISIONAL: these are the prices from ADR-0030 (DEC-16), taken from the old site.
 * The owner has not signed them off. Nothing is charged from this website.
 * No spot counters and no deadlines: the site never shows scarcity it cannot prove.
 */

/**
 * Prices stay off the site until DEC-16 is agreed with the owner (Arnav, ST6, 19 Nov 2026).
 * The plans and what they include still show. Turning prices on is this one line.
 */
export const showPrices = false;
export type PlanId = 'design-partner' | 'early-bird' | 'standard';

export type Plan = {
  id: PlanId;
  name: string;
  /** US dollars per company per month. */
  pricePerMonth: number;
  forWhom: string;
  cta: string;
};

export const plans: readonly Plan[] = [
  {
    id: 'design-partner',
    name: 'Design Partner',
    pricePerMonth: 260,
    forWhom:
      'For the first companies who want to shape the product with us. You work directly with our team and tell us what is missing.',
    cta: 'Apply as a Design Partner',
  },
  {
    id: 'early-bird',
    name: 'Early Bird',
    pricePerMonth: 280,
    forWhom: 'For companies joining during early access.',
    cta: 'Apply for Early Bird',
  },
  {
    id: 'standard',
    name: 'Standard',
    pricePerMonth: 400,
    forWhom: 'The regular plan.',
    cta: 'Get early access',
  },
];

export const lowestPrice = Math.min(...plans.map((p) => p.pricePerMonth));

export const everyPlanIncludes = [
  'QuickBooks and Stripe connections, read-only.',
  'Cash & runway, Revenue, Spending and Scenarios.',
  'The AI CFO, with memory of your decisions.',
  'Action required and the morning email.',
  'Nightly sync and Refresh now.',
] as const;

/** The old site linked with ?plan=design and ?plan=earlybird; redirects keep the query string. */
const planAliases: Record<string, PlanId> = {
  'design-partner': 'design-partner',
  design: 'design-partner',
  'early-bird': 'early-bird',
  earlybird: 'early-bird',
  standard: 'standard',
};

export function planFromQuery(value: string | string[] | undefined): PlanId | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v) return undefined;
  return planAliases[v.toLowerCase()];
}
