/**
 * Facts about the site that more than one page needs. Change them here, nowhere else.
 * Copy lives in the pages; see docs/website/wireframes.md for the approved words.
 */

/** The site's own address. Set WEB_URL per environment; it is read at build time. */
export const siteUrl = (process.env.WEB_URL || 'http://localhost:3001').replace(/\/+$/, '');

export const site = {
  name: 'StratiqAI',
  headline: 'The AI CFO for founders who don’t speak finance.',
  description:
    'Nova, your AI CFO, reads your QuickBooks and Stripe every night, tells you in plain English how long your money lasts, and remembers why you decided.',
  legalEntity: 'NeuraCraft LLC',
  legalPlace: 'Chicago, Illinois',
  /**
   * PROVISIONAL: a placeholder until the owner names the public mailbox
   * (docs/website/README.md, question 11). Override with NEXT_PUBLIC_CONTACT_EMAIL.
   */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'hello@stratiqai.ai',
  linkedin: 'https://www.linkedin.com/company/stratiqai',
} as const;

/** Where the app lives, for "Sign in". Set APP_URL per environment. */
export const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

/**
 * The announcement bar (S2.7.9): one line above the header for a launch or news. Set `on: false` to hide it.
 * Its words follow the claims audit: nothing here that V1 doesn't do.
 */
export const announcement = {
  on: true,
  text: 'StratiqAI is in early access. A person from our team replies to every request.',
  href: '/early-access',
  cta: 'Get early access',
} as const;

export const headerLinks = [
  { href: '/how-it-works', label: 'How it works' },
  { href: '/product', label: 'Product' },
  { href: '/security', label: 'Security' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/blog', label: 'Blog' },
] as const;

export const footerColumns = [
  {
    title: 'Product',
    links: [
      { href: '/how-it-works', label: 'How it works' },
      { href: '/product', label: 'Product' },
      { href: '/security', label: 'Security' },
      { href: '/pricing', label: 'Pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/blog', label: 'Blog' },
      { href: '/early-access', label: 'Contact' },
      { href: site.linkedin, label: 'LinkedIn', external: true },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/legal/privacy', label: 'Privacy policy' },
      { href: '/legal/terms', label: 'Terms of service' },
      { href: '/legal/cookies', label: 'Cookie policy' },
    ],
  },
] as const;

/**
 * Every page that should be indexed, for the sitemap and the end-to-end tests.
 * The DRAFT legal pages are left out until the owner signs them off.
 */
export const indexedPaths = [
  '/',
  '/how-it-works',
  '/product',
  '/security',
  '/pricing',
  '/about',
  '/blog',
  '/early-access',
] as const;

export const legalPaths = ['/legal/privacy', '/legal/terms', '/legal/cookies'] as const;
