import { ClosingBand, Notice, PageTop } from '@/components/blocks';
import { MetricCard } from '@stratiq/ui';
import { Conversation, ExamplePanel } from '@/components/examples';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata({
  title: 'Product',
  description:
    'What StratiqAI version 1 does: runway first, an AI CFO that answers from your real numbers, and an Action required list.',
  path: '/product',
});

// The app's own room names, in the app's order.
const rooms = [
  {
    name: 'Cash & runway',
    text: 'Projected runway first, with current runway beside it, and a 24-month forecast.',
  },
  { name: 'Revenue', text: 'MRR from your Stripe subscriptions, and where it changed.' },
  {
    name: 'Spending',
    text: 'Where the money goes, with the four burn figures: Gross Burn, Cash Burn, Operating Net Burn and Net Cash Burn.',
  },
  { name: 'Scenarios', text: 'Base, Best and Worst, side by side on one chart.' },
  { name: 'Ask', text: 'Your AI CFO. Answers from your saved numbers and remembers your decisions.' },
  { name: 'Action required', text: 'What needs you, tagged High, Medium or Low.' },
  { name: 'Connections', text: 'QuickBooks and Stripe: when each last synced, and a Refresh now button.' },
] as const;

// Parked on purpose (docs/plan/README.md, section 14). Listed so nobody has to guess.
const notInV1 = [
  'Bank feeds.',
  'Spreadsheet imports and file uploads.',
  'Currencies other than US dollars.',
  'Voice and a mobile app.',
  'Hires and one-off purchases inside scenarios.',
  'Views across several companies for accountants.',
] as const;

export default function ProductPage() {
  return (
    <>
      <PageTop
        title="What StratiqAI does in version 1"
        intro="One place for your cash, burn, revenue and runway, an AI CFO that knows them, and a short list of what needs you."
      >
        <Notice>StratiqAI is in early access. This page describes version 1 and nothing beyond it.</Notice>
      </PageTop>

      <section className="section" aria-labelledby="rooms">
        <div className="container-page">
          <h2 id="rooms" className="h-section">
            What is inside
          </h2>
          <dl className="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-2">
            {rooms.map((room) => (
              <div key={room.name} className="border-t border-line pt-4">
                <dt className="h-card">{room.name}</dt>
                <dd className="muted mt-1">{room.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="section border-y border-line bg-surface" aria-labelledby="held-to">
        <div className="container-page">
          <h2 id="held-to" className="h-section">
            Three things we hold ourselves to
          </h2>
          <div className="mt-8 grid gap-8 lg:grid-cols-3">
            <div>
              <ExamplePanel label="Open any number">
                <MetricCard
                  label="Net Cash Burn, October"
                  value="$84,210"
                  caption="Built from 312 rows. Open to see them."
                />
              </ExamplePanel>
              <h3 className="h-card mt-5">Numbers come from one place</h3>
              <p className="muted mt-2">
                Every number on screen, in the email and in a chat answer comes from the same saved
                calculation. Open it to see the rows.
              </p>
            </div>
            <div>
              <ExamplePanel label="Ask">
                <Conversation
                  question="Why is burn higher than we planned in spring?"
                  answer="Payroll is $18,400 a month higher than in April."
                  remembered="You accepted a higher burn to hire two engineers before the launch (decided 4 March)."
                />
              </ExamplePanel>
              <h3 className="h-card mt-5">The AI CFO remembers the why</h3>
              <p className="muted mt-2">
                When you decide to hold a hire or accept a higher burn, the reason is kept with the numbers.
                Months later you can ask why.
              </p>
            </div>
            <div>
              <ExamplePanel label="Plain English first">
                <MetricCard
                  label="When your cash runs out"
                  value="Jan 2028"
                  caption="Projected runway: 14 months, Base scenario"
                />
              </ExamplePanel>
              <h3 className="h-card mt-5">Plain English first</h3>
              <p className="muted mt-2">
                The everyday words first, the finance term second, the maths when you ask for it.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="not-in-v1">
        <div className="container-page">
          <h2 id="not-in-v1" className="h-section">
            Not in version 1
          </h2>
          <p className="lead mt-4">We would rather tell you now.</p>
          <ul className="mt-6 max-w-2xl list-disc space-y-2 pl-5 text-lg">
            {notInV1.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="muted mt-6 max-w-2xl">
            If one of these decides it for you, tell us on the early-access form. It helps us choose what
            comes next.
          </p>
        </div>
      </section>

      <ClosingBand />
    </>
  );
}
