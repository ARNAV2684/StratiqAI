import { ClosingBand, PageTop } from '@/components/blocks';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata({
  title: 'How it works',
  description:
    'Connect QuickBooks and Stripe, see your numbers, ask your AI CFO, and get one email each morning with what needs you.',
  path: '/how-it-works',
});

const steps = [
  {
    title: 'Connect QuickBooks and Stripe',
    paragraphs: [
      'After our team sets up your company, you get an invite link and choose your own password. Then you connect QuickBooks and Stripe, one click each, by signing in to them and approving read-only access.',
      'The first load reads up to 24 months of history. A screen tells you we are reading your books while it runs.',
    ],
    goodToKnow:
      'Read-only means StratiqAI cannot create, change or delete anything in QuickBooks or Stripe, and it cannot move money.',
  },
  {
    title: 'See your numbers',
    paragraphs: [
      'StratiqAI works out your cash, burn, revenue and runway by fixed rules, the same way every time. The headline is projected runway: the month your cash is expected to run out.',
      'A 24-month forecast shows Base, Best and Worst scenarios. Any number opens to the rows it was built from.',
    ],
    goodToKnow:
      'Your numbers refresh every night, and whenever you press Refresh now. Version 1 works in US dollars.',
  },
  {
    title: 'Ask your AI CFO',
    paragraphs: [
      'Ask in plain English: why did burn go up, how long is our runway if revenue stays flat, what changed since last month.',
      'The AI CFO answers from your saved numbers. It does not do its own maths. When you make a decision, it keeps what you decided and why, and uses that the next time you ask.',
    ],
    goodToKnow: 'If the numbers cannot answer a question, it says so.',
  },
  {
    title: 'Get the morning email',
    paragraphs: [
      'After each nightly sync, fixed rules check your numbers and fill an Action required list. Each item is tagged High, Medium or Low.',
      'Each morning you get one email with the new High and Medium items. It never repeats an item. Dismiss one with a reason and the reason is remembered.',
    ],
    goodToKnow: 'The rules are fixed and written down. The list is not an AI guess.',
  },
] as const;

const needs = [
  'A QuickBooks Online company.',
  'A Stripe account.',
  'Permission to connect both (usually an admin).',
  'Books in US dollars.',
] as const;

export default function HowItWorksPage() {
  return (
    <>
      <PageTop
        title="How StratiqAI works"
        intro="Four steps, from connecting your books to an email each morning that tells you what needs you."
      />

      <section className="section" aria-label="The four steps">
        <div className="container-page">
          <ol className="space-y-12">
            {steps.map((step, index) => (
              <li key={step.title} className="grid gap-4 md:grid-cols-[8rem_1fr]">
                <p className="eyebrow pt-1" aria-hidden="true">
                  Step {index + 1}
                </p>
                <div className="max-w-2xl">
                  <h2 className="h-section">{step.title}</h2>
                  {step.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="mt-4 text-lg">
                      {paragraph}
                    </p>
                  ))}
                  <p className="notice mt-5 text-[0.9375rem]">
                    <strong>Good to know: </strong>
                    {step.goodToKnow}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section border-t border-line bg-surface" aria-labelledby="needs">
        <div className="container-page">
          <h2 id="needs" className="h-section">
            What you need to start
          </h2>
          <ul className="mt-6 max-w-2xl list-disc space-y-2 pl-5 text-lg">
            {needs.map((need) => (
              <li key={need}>{need}</li>
            ))}
          </ul>
        </div>
      </section>

      <ClosingBand />
    </>
  );
}
