import Link from 'next/link';
import type { ReactNode } from 'react';

/** The top of every page: one h1 and one introduction. */
export function PageTop({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  return (
    <section className="section-tight border-b border-line bg-surface">
      <div className="container-page">
        <h1 className="h-display max-w-3xl">{title}</h1>
        <p className="lead mt-5">{intro}</p>
        {children ? <div className="mt-6">{children}</div> : null}
      </div>
    </section>
  );
}

/** The same closing block on every page (docs/website/wireframes.md, "On every page"). */
export function ClosingBand() {
  return (
    <section className="section-tight border-t border-line bg-accent-soft" aria-labelledby="closing-band">
      <div className="container-page flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 id="closing-band" className="h-section">
            See your own numbers in StratiqAI
          </h2>
          <p className="mt-2 max-w-xl text-ink">
            StratiqAI is in early access. Tell us about your company and a person from our team will reply.
          </p>
        </div>
        <Link href="/early-access" className="btn btn-primary shrink-0">
          Get early access
        </Link>
      </div>
    </section>
  );
}

export function Notice({
  children,
  kind = 'info',
  label,
}: {
  children: ReactNode;
  kind?: 'info' | 'draft';
  label?: string;
}) {
  return (
    <div className={`notice ${kind === 'draft' ? 'notice-draft' : ''}`} role="note" aria-label={label}>
      {children}
    </div>
  );
}

/** A titled point with a line or two under it. Used in grids of equals. */
export function Point({
  title,
  children,
  as = 'h3',
}: {
  title: string;
  children: ReactNode;
  as?: 'h3' | 'h2';
}) {
  const Heading = as;
  return (
    <div>
      <Heading className="h-card">{title}</Heading>
      <p className="muted mt-2">{children}</p>
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="link font-medium">
      {children}
    </Link>
  );
}
