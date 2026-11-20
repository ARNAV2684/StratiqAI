import { ClosingBand, Notice, PageTop, Point, TextLink } from '@/components/blocks';
import { KeptApartDrawing, ReadOnlyDrawing } from '@/components/drawings/trust';
import { pageMetadata } from '@/lib/metadata';
import { site } from '@/lib/site';

export const metadata = pageMetadata({
  title: 'Security',
  description:
    'Read-only connections, data kept apart for every company, encrypted connection tokens and an audit log. How we look after your books.',
  path: '/security',
});

const can = [
  'Read your QuickBooks transactions, accounts and reports.',
  'Read your Stripe customers, subscriptions, invoices and payments.',
] as const;

const cannot = [
  'Create, change or delete anything in QuickBooks or Stripe.',
  'Move money or issue refunds.',
  'See your QuickBooks or Stripe password. You sign in on their pages, not ours.',
] as const;

// The version 1 controls from the plan (S14), in plain words. No certificate is claimed.
const controls = [
  {
    title: 'Kept apart',
    text: "Each company's data is separated from every other company's in the database itself, and that separation is tested.",
  },
  {
    title: 'Encrypted',
    text: 'Data is encrypted in transit and at rest. The tokens that let us read QuickBooks and Stripe are encrypted again on top.',
  },
  {
    title: 'Logged',
    text: 'Every change is written to an audit log that the app cannot edit or delete.',
  },
  {
    title: 'Least access',
    text: 'Our staff see only what their job needs. Support access to a company needs a reason, is time-limited and is logged.',
  },
  {
    title: 'No secrets in code',
    text: 'Keys are kept out of our code and logs, and every change is scanned for them.',
  },
  {
    title: 'Yours to take or delete',
    text: "You can ask for an export of your numbers, memories and decisions, or for your company's data to be deleted.",
  },
] as const;

export default function SecurityPage() {
  return (
    <>
      <PageTop
        title="How we look after your data"
        intro="Connecting your books is a big ask. Here is exactly what StratiqAI can and cannot do, in plain words."
      >
        <Notice>
          We are building to SOC 2 controls. We are not certified yet, and we will not say we are until an
          independent auditor has confirmed it.
        </Notice>
      </PageTop>

      <section className="section" aria-labelledby="read-only">
        <div className="container-page">
          <h2 id="read-only" className="h-section">
            Read-only, by design
          </h2>
          <div className="mt-xl">
            <ReadOnlyDrawing />
          </div>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <div className="card">
              <h3 className="h-card">It can</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                {can.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="card">
              <h3 className="h-card">It cannot</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                {cannot.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="muted mt-6 max-w-2xl">
            You can disconnect either source at any time from the Connections room.
          </p>
        </div>
      </section>

      <section className="section border-y border-line bg-surface" aria-labelledby="protected">
        <div className="container-page">
          <h2 id="protected" className="h-section">
            How your data is protected
          </h2>
          <p className="muted mt-4 max-w-2xl">
            This is how version 1 is built. We update this page as each control is tested.
          </p>
          <div className="mt-xl">
            <KeptApartDrawing />
          </div>
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {controls.map((control) => (
              <Point key={control.title} title={control.title}>
                {control.text}
              </Point>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="ai">
        <div className="container-page">
          <h2 id="ai" className="h-section">
            How the AI CFO uses your numbers
          </h2>
          <p className="mt-6 max-w-2xl text-lg">
            The AI CFO reads the numbers StratiqAI has already worked out and saved. It does not calculate its
            own, and its answers are checked against those saved numbers before you see them. To write an
            answer, the relevant figures are sent to our AI provider. The provider is named in our list of
            subprocessors.
          </p>

          <h2 id="vendors" className="h-section mt-14">
            Who else handles your data
          </h2>
          <p className="mt-6 max-w-2xl text-lg">
            We use a small number of vendors for hosting, the database, email and the AI model. The full list
            of subprocessors will be published with our privacy policy before launch. Ask us for the current
            list at any time.
          </p>
          <p className="mt-4">
            <TextLink href="/legal/privacy">Privacy policy (draft)</TextLink>
          </p>

          <h2 id="report" className="h-section mt-14">
            Found a security problem?
          </h2>
          <p className="mt-6 max-w-2xl text-lg">
            Email us at{' '}
            <a className="link" href={`mailto:${site.contactEmail}`}>
              {site.contactEmail}
            </a>
            . We read every report.
          </p>
        </div>
      </section>

      <ClosingBand />
    </>
  );
}
