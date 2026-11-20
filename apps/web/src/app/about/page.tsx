import { ClosingBand, PageTop, Point } from '@/components/blocks';
import { pageMetadata } from '@/lib/metadata';
import { site } from '@/lib/site';

export const metadata = pageMetadata({
  title: 'About',
  description:
    'StratiqAI is built for companies with CFO-level complexity and no full-time finance leader. A product of NeuraCraft LLC, Chicago.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <>
      <PageTop
        title="About StratiqAI"
        intro="StratiqAI is built for companies with CFO-level complexity and no full-time finance leader."
      />

      <section className="section" aria-labelledby="why">
        <div className="container-page">
          <h2 id="why" className="h-section">
            Why we are building it
          </h2>
          <div className="mt-lg max-w-2xl space-y-md text-lg text-ink-2">
            <p>
              Most young companies reach a point where the money questions get hard before there is anyone
              whose job it is to answer them. The founder becomes the finance team, usually at night.
            </p>
            <p>
              The tools they already have record what happened. None of them remembers why. StratiqAI is our
              answer: continuous AI finance that remembers the why behind every decision.
            </p>
            <p>
              We start small on purpose: two connections, a handful of numbers we can prove, and an AI CFO
              that only says what the numbers support.
            </p>
          </div>
        </div>
      </section>

      <section className="section border-y border-rule bg-paper-2" aria-labelledby="held-to">
        <div className="container-page">
          <h2 id="held-to" className="h-section">
            What we hold ourselves to
          </h2>
          <div className="mt-xl grid gap-md md:grid-cols-3 [&>div]:rounded-[14px] [&>div]:border [&>div]:border-rule [&>div]:bg-paper [&>div]:p-lg">
            <Point title="Plain English first">
              The everyday words first, the finance term second, the maths when you ask for it.
            </Point>
            <Point title="Every number traces to its source">
              If we show a number, you can open it and see the rows it came from.
            </Point>
            <Point title="Honest about what is not built">
              We say what version 1 does and what it does not, on this site and in the product.
            </Point>
          </div>
        </div>
      </section>

      {/* A short founder note belongs here once the owner supplies the words (docs/website/README.md, question 4). */}
      <section className="section" aria-labelledby="company">
        <div className="container-page">
          <h2 id="company" className="h-section">
            The company
          </h2>
          <p className="mt-6 max-w-2xl text-lg">
            {site.name} is a product of {site.legalEntity}, based in {site.legalPlace}.
          </p>
          <ul className="mt-4 space-y-2 text-lg">
            <li>
              <a className="link" href={site.linkedin} rel="noopener">
                StratiqAI on LinkedIn
              </a>
            </li>
            <li>
              <a className="link" href={`mailto:${site.contactEmail}`}>
                {site.contactEmail}
              </a>
            </li>
          </ul>
        </div>
      </section>

      <ClosingBand />
    </>
  );
}
