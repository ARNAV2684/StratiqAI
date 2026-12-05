import { ClosingBand, Notice, PageTop } from '@/components/blocks';
import { Clip } from '@/components/product/clip';
import { homeFacts } from '@/lib/home-facts';
import { pageMetadata } from '@/lib/metadata';
import { cents, dayLong, monthCount, monthLong } from '@stratiq/ui/nova';

export const metadata = pageMetadata({
  title: 'Product',
  description:
    'What StratiqAI version 1 does: runway first, an AI CFO that answers from your real numbers, and an Action required list.',
  path: '/product',
});

/**
 * The app's rooms, each with a short clip of it working on the practice company (S2.4; Arnav, 21 Nov 2026:
 * clips on the Product page first). Clips come from scripts/web-clips/record.mjs; sizes are the files' own.
 */
const rooms = [
  {
    name: 'Cash Forecast',
    text: 'When the money runs out, first. Projected runway with current runway beside it, and a 24-month forecast on three cases: Worst, Base and Best.',
    clip: {
      id: 'runway',
      width: 1040,
      height: 1180,
      label: 'Switching the forecast between Worst, Best and Base',
    },
  },
  {
    name: 'Revenue',
    text: 'MRR from your Stripe subscriptions, who moved it, and where each figure came from. Open any number to see how it was worked out.',
    clip: { id: 'revenue', width: 1040, height: 800, label: 'Opening MRR to see where it came from' },
  },
  {
    name: 'Spending',
    text: 'Where the money goes, by vendor and category, with your profit and loss month by month and the four burn figures.',
    clip: { id: 'spending', width: 1040, height: 900, label: 'Opening Expenses in the profit and loss' },
  },
  {
    name: 'Decision Lab',
    text: 'Test a hire before you make it: how many people, the monthly cost of each, and the start month. Watch the run-out month move. A what-if never changes your forecast.',
    clip: {
      id: 'scenarios',
      width: 1040,
      height: 1120,
      label: 'Trying two, then three hires and seeing the runway change',
    },
  },
  {
    name: 'Ask Nova',
    text: 'Ask in plain English. Nova answers from your saved numbers, shows the rows it checked, and remembers what you decided and why.',
    clip: {
      id: 'ask',
      width: 1040,
      height: 800,
      label: 'Asking Nova whether two more engineers are affordable',
    },
  },
  {
    name: 'Action required',
    text: 'What needs you, tagged High, Medium or Low, plus the good news. Mark an item reviewed and Nova stops raising it.',
    clip: { id: 'action-required', width: 1040, height: 1000, label: 'Marking an item reviewed' },
  },
  {
    name: 'Connections',
    text: 'QuickBooks and Stripe, both read-only: what Nova reads from each, and when it last read them.',
    clip: {
      id: 'connections',
      width: 1040,
      height: 800,
      label: 'The read-only connections to QuickBooks and Stripe',
    },
  },
] as const;

// Parked on purpose (docs/plan/README.md, section 14). Listed so nobody has to guess.
const notInV1 = [
  'Bank feeds.',
  'Spreadsheet imports and file uploads.',
  'Currencies other than US dollars.',
  'A mobile app.',
  'One-off purchases and hiring plans for several roles inside scenarios (a simple hire is in).',
  'Views across several companies for accountants.',
] as const;

export default function ProductPage() {
  // The examples are the practice company's own figures (S2.4), not made-up ones.
  const f = homeFacts();
  const burn = f.tiles[1]!;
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
          <p className="lead mt-md text-ink-2">
            Each clip is the app itself, working on a practice company’s books.
          </p>
          <ol className="mt-2xl space-y-3xl">
            {rooms.map((room, i) => (
              <li
                key={room.name}
                className="grid items-center gap-xl lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"
              >
                <div className={i % 2 === 1 ? 'lg:order-2' : undefined}>
                  <p className="num text-sm text-muted" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </p>
                  <h3 className="mt-xs text-2xl font-medium tracking-[-0.02em] text-ink">{room.name}</h3>
                  <p className="mt-sm max-w-md text-md text-ink-2">{room.text}</p>
                </div>
                <div className={i % 2 === 1 ? 'lg:order-1' : undefined}>
                  <Clip {...room.clip} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section border-y border-rule bg-paper-2" aria-labelledby="held-to">
        <div className="container-page">
          <h2 id="held-to" className="h-section">
            Three things we hold ourselves to
          </h2>
          <div className="mt-xl grid gap-xl lg:grid-cols-3">
            <div>
              {/* Drawn as plain HTML: the app's MetricTile carries the chart library, and the header's link
                  preloads this page everywhere, so it would weigh on every page (S2.5.2). */}
              <figure data-practice className="panel p-lg">
                <figcaption className="label">
                  {burn.label}, {monthLong(burn.period)}
                </figcaption>
                <p className="num mt-xs text-[2rem] leading-none text-ink">{cents(burn.value)}</p>
                <p className="mt-sm text-sm text-ink-2">{burn.plain}</p>
                <p className="mt-md">
                  <span className="chip">
                    {burn.source.source === 'stripe' ? 'Stripe' : 'QuickBooks'} · {burn.source.rows} rows
                  </span>
                </p>
              </figure>
              <h3 className="h-card mt-lg">Numbers come from one place</h3>
              <p className="muted mt-xs">
                Every number on screen, in the email and in a chat answer comes from the same saved
                calculation. Open it to see the rows.
              </p>
            </div>
            <div>
              <figure data-practice className="panel p-lg">
                <figcaption className="label">{dayLong(f.memory.decided_on)}</figcaption>
                <p className="mt-2xs text-lg text-ink">{f.memory.decision}</p>
                <p className="mt-sm text-sm text-ink-2">
                  <span className="text-muted">Why: </span>
                  {f.memory.reason}
                </p>
                {f.memory.outcome ? (
                  <p className="mt-2xs text-sm text-ink">
                    <span className="text-muted">What happened: </span>
                    {f.memory.outcome}
                  </p>
                ) : null}
              </figure>
              <h3 className="h-card mt-lg">Nova remembers the why</h3>
              <p className="muted mt-xs">
                When you decide to hire, hold a price or accept a higher burn, the reason is kept with the
                numbers. Months later you can ask why, and see how it turned out.
              </p>
            </div>
            <div>
              <figure data-practice className="panel p-lg">
                <figcaption className="label">In plain English</figcaption>
                <p className="mt-2xs text-xl leading-snug text-ink">Your money {f.cases.base.lastsWords}.</p>
                <p className="mt-sm text-sm text-muted">
                  {f.cases.base.positive !== null
                    ? `Projected runway: not applicable, cash-flow positive by ${monthLong(f.cases.base.positive)}, base case`
                    : `Projected runway: ${monthCount(f.cases.base.n)}, base case`}
                </p>
              </figure>
              <h3 className="h-card mt-lg">Plain English first</h3>
              <p className="muted mt-xs">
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
