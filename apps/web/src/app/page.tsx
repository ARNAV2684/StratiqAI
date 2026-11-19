import Link from 'next/link';
import { ClosingBand, Point, TextLink } from '@/components/blocks';
import { MetricCard } from '@stratiq/ui';
import { ActionList, Conversation, ExamplePanel } from '@/components/examples';
import { pageMetadata } from '@/lib/metadata';
import { lowestPrice, showPrices } from '@/lib/plans';
import { site, siteUrl } from '@/lib/site';

export const metadata = pageMetadata({
  title: 'StratiqAI · An AI CFO that remembers your decisions',
  absoluteTitle: true,
  description: site.description,
  path: '/',
});

const steps = [
  {
    title: 'Connect',
    text: 'Connect QuickBooks and Stripe in one click each. Read-only: StratiqAI never changes your books or moves money.',
  },
  {
    title: 'See your numbers',
    text: 'Cash, burn, revenue and runway, worked out the same way every time. Open any number to see the rows behind it.',
  },
  {
    title: 'Ask your AI CFO',
    text: 'Ask a question in plain English. It answers from your saved numbers and remembers what you decided and why.',
  },
  {
    title: 'Get the morning email',
    text: 'After each nightly sync, an Action required list is updated. One email tells you what is new.',
  },
] as const;

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: site.name,
  legalName: site.legalEntity,
  url: siteUrl,
  sameAs: [site.linkedin],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />

      {/* 1. Hero */}
      <section className="section border-b border-line bg-surface">
        <div className="container-page grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="eyebrow">For founders who are also the finance team</p>
            <h1 className="h-display mt-4">{site.headline}</h1>
            <p className="lead mt-5">
              StratiqAI reads your QuickBooks and Stripe, works out your cash, burn and runway, and tells you
              each morning what needs your attention.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/early-access" className="btn btn-primary">
                Get early access
              </Link>
              <Link href="/how-it-works" className="btn btn-quiet">
                See how it works
              </Link>
            </div>
            <p className="muted mt-4 text-sm">Read-only connections. No card needed to apply.</p>
          </div>

          <ExamplePanel label="Your morning, at a glance">
            <MetricCard
              label="When your cash runs out"
              value="Jan 2028"
              caption="Projected runway: 14 months at today's pace"
              headingLevel={2}
            />
            <ActionList
              items={[
                { level: 'High', text: 'Net Cash Burn is up 22% on last month' },
                { level: 'Medium', text: 'Two look-alike payments to the same vendor' },
              ]}
            />
            <Conversation
              question="Why did burn go up?"
              answer="Payroll rose $18,400 after the two hires you approved in March."
            />
          </ExamplePanel>
        </div>
      </section>

      {/* 2. The problem */}
      <section className="section" aria-labelledby="problem">
        <div className="container-page">
          <h2 id="problem" className="h-section max-w-2xl">
            The numbers are in your tools. The reasons are in your head.
          </h2>
          <div className="mt-6 max-w-2xl space-y-4 text-lg">
            <p>
              QuickBooks knows what you spent. Stripe knows what you earned. Neither knows why you hired
              early, held a price, or pushed a launch.
            </p>
            <p className="muted">
              When you are the founder and the finance team, that reasoning lives in your memory and in old
              messages. Six months later, nobody can say why the plan changed. StratiqAI keeps the numbers and
              the reasons together.
            </p>
          </div>
        </div>
      </section>

      {/* 3. How it works */}
      <section className="section border-y border-line bg-surface" aria-labelledby="how">
        <div className="container-page">
          <h2 id="how" className="h-section">
            How it works
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title}>
                <p className="eyebrow" aria-hidden="true">
                  Step {index + 1}
                </p>
                <h3 className="h-card mt-2">{step.title}</h3>
                <p className="muted mt-2">{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8">
            <TextLink href="/how-it-works">How it works, step by step</TextLink>
          </p>
        </div>
      </section>

      {/* 4. Product glimpses */}
      <section className="section" aria-labelledby="glimpses">
        <div className="container-page">
          <h2 id="glimpses" className="h-section">
            What you get in version 1
          </h2>
          <div className="mt-8 grid gap-8 lg:grid-cols-3">
            <div>
              <ExamplePanel label="Runway">
                <div className="grid grid-cols-2 gap-3">
                  <MetricCard label="Projected runway" value="14 mo" caption="Base scenario" />
                  <MetricCard label="Current runway" value="16 mo" caption="At the 6-month average" />
                </div>
              </ExamplePanel>
              <h3 className="h-card mt-5">Runway first</h3>
              <p className="muted mt-2">
                The month your cash is projected to run out, with a 24-month forecast and Base, Best and Worst
                scenarios.
              </p>
            </div>
            <div>
              <ExamplePanel label="Ask">
                <Conversation
                  question="Can we afford the hire we talked about?"
                  answer="On the Base scenario, yes: projected runway goes from 14 months to 12."
                  remembered="You chose to wait until MRR passes $60,000 (decided 4 March)."
                />
              </ExamplePanel>
              <h3 className="h-card mt-5">An AI CFO that remembers</h3>
              <p className="muted mt-2">
                Answers come from your saved numbers, never from guesswork. Decisions and their reasons are
                kept.
              </p>
            </div>
            <div>
              <ExamplePanel label="Action required">
                <ActionList
                  items={[
                    { level: 'High', text: 'Net Cash Burn is up 22% on last month' },
                    { level: 'Medium', text: 'Two look-alike payments to the same vendor' },
                    { level: 'Low', text: 'Stripe has not synced for two days' },
                  ]}
                />
              </ExamplePanel>
              <h3 className="h-card mt-5">Action required</h3>
              <p className="muted mt-2">
                A short list of what needs you, filled by fixed rules after every sync. Dismiss an item with a
                reason and that is remembered too.
              </p>
            </div>
          </div>
          <p className="mt-8">
            <TextLink href="/product">See the product</TextLink>
          </p>
        </div>
      </section>

      {/* 5. Trust */}
      <section className="section border-y border-line bg-surface" aria-labelledby="trust">
        <div className="container-page">
          <h2 id="trust" className="h-section">
            Built to be trusted with your books
          </h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-2">
            <Point title="Read-only">
              StratiqAI reads from QuickBooks and Stripe. It cannot create, change or delete anything in them.
            </Point>
            <Point title="Every number traces back">
              Each figure comes from a saved calculation and opens to the rows it was built from.
            </Point>
            <Point title="The AI does not do the maths">
              The AI CFO reads the same saved numbers you see. It does not calculate its own.
            </Point>
            <Point title="Your data is yours alone">
              Each company&apos;s data is kept apart from every other company&apos;s, and every change is
              written to an audit log.
            </Point>
          </div>
          <p className="mt-8 max-w-2xl">We are building to SOC 2 controls. We are not certified yet.</p>
          <p className="mt-3">
            <TextLink href="/security">How we look after your data</TextLink>
          </p>
        </div>
      </section>

      {/* 6. Pricing teaser */}
      <section className="section" aria-labelledby="pricing-teaser">
        <div className="container-page">
          <h2 id="pricing-teaser" className="h-section">
            Simple pricing while we are in early access
          </h2>
          <p className="lead mt-4">
            {showPrices ? `Three plans, from $${lowestPrice} a month.` : 'Three plans.'} Every plan includes
            both connections, the dashboard, the AI CFO, Action required and the morning email.
          </p>
          <p className="mt-6">
            <Link href="/pricing" className="btn btn-quiet">
              See pricing
            </Link>
          </p>
        </div>
      </section>

      {/* 7. Closing band */}
      <ClosingBand />
    </>
  );
}
