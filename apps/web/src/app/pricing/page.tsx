import Link from 'next/link';
import { Check } from 'lucide-react';
import { ClosingBand, PageTop } from '@/components/blocks';
import { pageMetadata } from '@/lib/metadata';
import { everyPlanIncludes, lowestPrice, plans, showPrices } from '@/lib/plans';

export const metadata = pageMetadata({
  title: 'Pricing',
  description: showPrices
    ? `Three early-access plans from $${lowestPrice} a month. Every plan includes QuickBooks and Stripe, the dashboard and the AI CFO.`
    : 'Three early-access plans. Every plan includes QuickBooks and Stripe, the dashboard and the AI CFO.',
  path: '/pricing',
});

const questions = [
  {
    q: 'Do I need a card to apply?',
    a: 'No. The early-access form asks for no payment details.',
  },
  {
    q: 'How do I get started?',
    a: 'Send the form. A person from our team replies, and if StratiqAI is a fit you get an invite link.',
  },
  {
    q: 'Which tools does it connect to?',
    a: 'QuickBooks Online and Stripe. Nothing else in version 1.',
  },
  {
    q: 'What is a Design Partner?',
    a: 'One of the first companies to use StratiqAI, who agrees to tell us plainly what works and what does not.',
  },
] as const;

export default function PricingPage() {
  return (
    <>
      <PageTop
        title="Pricing"
        intro="Three plans while StratiqAI is in early access. Every plan includes the whole of version 1."
      />

      {/*
        PROVISIONAL prices (ADR-0030 / DEC-16) live in src/lib/plans.ts. The owner has not signed them
        off, so they are hidden (showPrices) and the page says the price is agreed with you.
        No spot counters, no deadlines, no crossed-out prices: nothing here that we cannot prove.
      */}
      <section className="section" aria-labelledby="plans">
        <div className="container-page">
          <h2 id="plans" className="sr-only">
            Plans
          </h2>
          <ul className="grid gap-md lg:grid-cols-3">
            {plans.map((plan) => (
              <li
                key={plan.id}
                data-plan={plan.id}
                className={`flex flex-col rounded-[14px] border bg-paper-2 p-lg ${plan.id === 'design-partner' ? 'border-accent' : 'border-rule'}`}
              >
                <h3 className="h-card">{plan.name}</h3>
                {showPrices ? (
                  <p className="mt-3">
                    <span className="text-4xl font-semibold tracking-tight">${plan.pricePerMonth}</span>
                    <span className="muted"> / month</span>
                  </p>
                ) : null}
                <p className="muted mt-4 flex-1">{plan.forWhom}</p>
                <Link
                  href={`/early-access?plan=${plan.id}`}
                  className={`btn mt-6 ${plan.id === 'design-partner' ? 'btn-primary' : 'btn-quiet'}`}
                >
                  {plan.cta}
                </Link>
              </li>
            ))}
          </ul>
          <p className="muted mt-6 max-w-2xl">
            {showPrices
              ? 'Prices are per company, per month, in US dollars, and are provisional while we are in early access. We confirm your plan and price with you before anything is charged.'
              : 'While we are in early access, we agree your plan and price with you before anything is charged.'}
          </p>
        </div>
      </section>

      <section className="section border-y border-rule bg-paper-2" aria-labelledby="includes">
        <div className="container-page">
          <h2 id="includes" className="h-section">
            Every plan includes
          </h2>
          <ul className="mt-xl grid max-w-4xl gap-x-xl gap-y-sm sm:grid-cols-2">
            {everyPlanIncludes.map((item) => (
              <li key={item} className="flex items-start gap-xs text-md text-ink">
                <Check size={18} aria-hidden="true" className="mt-[3px] shrink-0 text-ok" /> {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="questions">
        <div className="container-page">
          <h2 id="questions" className="h-section">
            Questions
          </h2>
          <dl className="mt-xl grid gap-x-xl gap-y-lg md:grid-cols-2">
            {questions.map((item) => (
              <div key={item.q} className="border-t border-rule pt-md">
                <dt className="h-card">{item.q}</dt>
                <dd className="muted mt-2">{item.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <ClosingBand />
    </>
  );
}
