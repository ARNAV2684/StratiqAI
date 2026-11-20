import Link from 'next/link';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { ClosingBand, Point, TextLink } from '@/components/blocks';
import { NovaHero } from '@/components/home/nova-hero';
import { ProblemStory } from '@/components/home/problem-story';
import { WhenVisible } from '@/components/home/when-visible';
import { homeFacts } from '@/lib/home-facts';
import { pageMetadata } from '@/lib/metadata';
import { site, siteUrl } from '@/lib/site';

/**
 * Home, in Nova's look (S2.4.1; Arnav, 21 Nov 2026: "Redo every page in Nova"), with the competitor
 * study's pieces (S2.7): early access inside the hero (S2.7.7), the read-only promise beside QuickBooks and
 * Stripe (S2.7.8), the problem as a story (S2.7.6), the three-way strip (S2.7.3), the live product
 * (S2.7.1) and the chaptered demo (S2.7.2). Positioning A (W1.4.1, decided 20 Nov). Every figure is the
 * practice run's.
 */
export const metadata = pageMetadata({
  title: 'StratiqAI · The AI CFO for founders who don’t speak finance',
  absoluteTitle: true,
  description: site.description,
  path: '/',
});

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: site.name,
  legalName: site.legalEntity,
  url: siteUrl,
  sameAs: [site.linkedin],
};

const reassurances = [
  'Read-only: it never changes your books',
  'No card needed to apply',
  'A person replies',
];

/** The three-way strip (S2.7.3; Hey Finance 01). Fair to each tool: what it does, in a word or two. */
const compare: { q: string; sheet: string; qb: string; nova: string }[] = [
  {
    q: 'When does the money run out?',
    sheet: 'If you build the model',
    qb: 'Past months only',
    nova: 'Every morning, with three cases',
  },
  {
    q: 'What does this month mean?',
    sheet: 'You work it out',
    qb: 'Reports to read',
    nova: 'One plain sentence',
  },
  {
    q: 'Can we afford a hire?',
    sheet: 'A new tab, by hand',
    qb: 'Not a forecast',
    nova: 'Ask, and see the change',
  },
  {
    q: 'Why did we decide that?',
    sheet: 'In someone’s head',
    qb: 'Not kept',
    nova: 'Remembered, and checked later',
  },
  {
    q: 'Is it up to date?',
    sheet: 'When you update it',
    qb: 'Yes, for the books',
    nova: 'Synced every night',
  },
];

export default function HomePage() {
  const facts = homeFacts();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />

      {/* 1. Hero, with early access inside it (S2.7.7) */}
      <section className="relative overflow-hidden border-b border-rule">
        <div className="container-page grid items-center gap-2xl py-2xl lg:grid-cols-[1.15fr_0.85fr] lg:py-3xl">
          <div>
            <p className="eyebrow">Nova, your AI CFO</p>
            <h1 className="h-display mt-sm max-w-[14ch]">The AI CFO for founders who don’t speak finance.</h1>
            <p className="lead mt-lg text-ink-2">
              Nova reads your QuickBooks and Stripe every night and tells you, in plain English, how long your
              money lasts. It remembers why you decided, and shows how often it was right.
            </p>

            <form action="/early-access" method="get" className="mt-xl max-w-lg">
              <label htmlFor="hero-email" className="visually-hidden">
                Your work email
              </label>
              <div className="flex flex-col gap-xs rounded-card border border-rule-2 bg-paper-2 p-2xs focus-within:border-accent sm:flex-row">
                <input
                  id="hero-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@company.com"
                  maxLength={254}
                  className="min-h-[44px] flex-1 bg-transparent px-sm text-md text-ink outline-none placeholder:text-muted"
                />
                <button type="submit" className="btn btn-primary min-h-[44px] px-lg">
                  Get early access
                </button>
              </div>
              <ul className="mt-sm flex flex-wrap gap-x-md gap-y-2xs text-sm text-ink-2">
                {reassurances.map((r) => (
                  <li key={r} className="flex items-center gap-2xs">
                    <Check size={14} aria-hidden="true" className="text-ok" /> {r}
                  </li>
                ))}
              </ul>
            </form>
          </div>

          <NovaHero facts={facts} />
        </div>
      </section>

      {/* 2. The read-only promise beside QuickBooks and Stripe (S2.7.8) */}
      <section aria-label="Connections" className="border-b border-rule bg-paper-2">
        <div className="container-page flex flex-col gap-sm py-lg md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-sm text-md text-ink">
            <span className="text-sm text-muted">Reads from</span>
            <span className="font-medium">QuickBooks</span>
            <span aria-hidden="true" className="text-rule-2">
              +
            </span>
            <span className="font-medium">Stripe</span>
          </p>
          <p className="flex items-center gap-xs text-sm text-ink-2">
            <ShieldCheck size={16} aria-hidden="true" className="text-ok" />
            Read-only. Nova can’t change your books or move money.
          </p>
        </div>
      </section>

      {/* 3. The problem as a story (S2.7.6) */}
      <ProblemStory facts={facts} />

      {/* 4. The three-way strip (S2.7.3) */}
      <section className="section border-y border-rule bg-paper-2" aria-labelledby="compare">
        <div className="container-page">
          <h2 id="compare" className="h-section">
            Spreadsheets, QuickBooks, or Nova
          </h2>
          <p className="lead mt-md text-ink-2">
            QuickBooks keeps your books. Nova sits on top and answers the questions you actually have.
          </p>
          <div
            className="mt-xl overflow-x-auto"
            role="region"
            aria-label="Comparison table, scrolls sideways"
            tabIndex={0}
          >
            <table className="w-full min-w-[40rem] border-collapse text-sm">
              <thead>
                <tr className="text-left">
                  <th scope="col" className="py-sm pr-md font-normal text-muted">
                    <span className="visually-hidden">Question</span>
                  </th>
                  <th scope="col" className="py-sm pr-md font-medium text-ink-2">
                    Spreadsheets
                  </th>
                  <th scope="col" className="py-sm pr-md font-medium text-ink-2">
                    QuickBooks
                  </th>
                  <th scope="col" className="rounded-t-card bg-accent-soft px-md py-sm font-medium text-ink">
                    Nova
                  </th>
                </tr>
              </thead>
              <tbody>
                {compare.map((row, i) => (
                  <tr key={row.q} className="border-t border-rule">
                    <th scope="row" className="py-md pr-md text-left text-md font-normal text-ink">
                      {row.q}
                    </th>
                    <td className="py-md pr-md text-muted">{row.sheet}</td>
                    <td className="py-md pr-md text-muted">{row.qb}</td>
                    <td
                      className={`bg-accent-soft px-md py-md font-medium text-ink ${i === compare.length - 1 ? 'rounded-b-card' : ''}`}
                    >
                      {row.nova}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. The live product (S2.7.1) */}
      <section className="section" aria-labelledby="live">
        <div className="container-page">
          <div className="flex flex-col gap-md md:flex-row md:items-end md:justify-between">
            <div>
              <h2 id="live" className="h-section">
                The real product, not a screenshot
              </h2>
              <p className="lead mt-md text-ink-2">
                This is StratiqAI running on a practice company’s books. Switch the case and watch the month
                the money runs out move.
              </p>
            </div>
            <TextLink href="/product">See the whole product</TextLink>
          </div>
          <div className="mt-xl">
            <WhenVisible piece="live" facts={facts} minHeight={900} />
          </div>
        </div>
      </section>

      {/* 6. The chaptered demo (S2.7.2) */}
      <section className="section border-t border-rule bg-paper-2" aria-labelledby="demo">
        <div className="container-page">
          <h2 id="demo" className="h-section">
            From your books to a decision, in five steps
          </h2>
          <p className="lead mt-md text-ink-2">The same five steps every founder goes through with Nova.</p>
          <div className="mt-xl">
            <WhenVisible piece="chapters" facts={facts} minHeight={440} />
          </div>
        </div>
      </section>

      {/* 7. Trust */}
      <section className="section border-t border-rule" aria-labelledby="trust">
        <div className="container-page">
          <h2 id="trust" className="h-section">
            Built to be trusted with your books
          </h2>
          <div className="mt-xl grid gap-xl sm:grid-cols-2 lg:grid-cols-4">
            <Point title="Read-only">
              Nova reads from QuickBooks and Stripe. It can’t create, change or delete anything in them.
            </Point>
            <Point title="Same answer, every time">
              Numbers are worked out by code from your books, not guessed by the AI. Ask twice, get the same
              figure.
            </Point>
            <Point title="Every number traces back">Open any figure to see the rows it was built from.</Point>
            <Point title="Your data stays yours">
              Each company’s data is kept apart from every other company’s, and every change is logged.
            </Point>
          </div>
          <p className="mt-xl max-w-2xl text-ink-2">
            We are building to SOC 2 controls. We are not certified yet.
          </p>
          <p className="mt-sm">
            <Link href="/security" className="link inline-flex items-center gap-2xs font-medium">
              How we look after your data <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </p>
        </div>
      </section>

      <ClosingBand />
    </>
  );
}
