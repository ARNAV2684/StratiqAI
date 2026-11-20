import type { ReactNode } from 'react';
import { Notice } from '@/components/blocks';
import { site } from '@/lib/site';

/**
 * The three legal pages share this layout. Each is a clearly marked DRAFT placeholder:
 * the real text is written with the owner (plan block S14.4.4, W2.1.6). Nothing here is legal advice
 * or a legal term; it only says, honestly, what is true of this website today.
 */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <div className="container-page">
        <h1 className="h-display">{title}</h1>
        <div className="mt-6">
          <Notice kind="draft" label="Draft">
            <p>
              <strong>DRAFT.</strong> This page is a placeholder. The final text is being prepared by{' '}
              {site.legalEntity} and is not yet in force.
            </p>
          </Notice>
        </div>
        <div className="prose mt-xl text-ink-2 [&_h2]:text-ink [&_h3]:text-ink">
          {children}
          <p>
            Questions? Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
          </p>
        </div>
      </div>
    </section>
  );
}
