import Link from 'next/link';
import type { ReactNode } from 'react';

/** The top of every page: one h1 and one introduction, in Nova's look (S2.4). */
export function PageTop({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  return (
    <section className="border-b border-rule">
      <div className="container-page py-2xl md:py-3xl">
        <h1 className="h-display max-w-[18ch]">{title}</h1>
        <p className="lead mt-lg text-ink-2">{intro}</p>
        {children ? <div className="mt-lg">{children}</div> : null}
      </div>
    </section>
  );
}

/** The same closing block on every page (docs/website/wireframes.md, "On every page"), with Nova. */
export function ClosingBand() {
  return (
    <section className="section-tight" aria-labelledby="closing-band">
      <div className="container-page">
        <div className="flex flex-col items-start gap-lg rounded-[14px] border border-rule bg-paper-2 p-xl md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-lg">
            <div>
              <h2 id="closing-band" className="h-section">
                See your own numbers in StratiqAI
              </h2>
              <p className="mt-xs max-w-xl text-ink-2">
                StratiqAI is in early access. Tell us about your company and a person from our team will
                reply.
              </p>
            </div>
          </div>
          <Link href="/early-access" className="btn btn-primary shrink-0">
            Get early access
          </Link>
        </div>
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
