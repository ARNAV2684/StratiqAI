import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <section className="section">
      <div className="container-page">
        <h1 className="h-display">We can&apos;t find that page</h1>
        <p className="lead mt-lg text-ink-2">It may have moved when we rebuilt the site.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary">
            Go to the home page
          </Link>
          <Link href="/early-access" className="btn btn-quiet">
            Get early access
          </Link>
        </div>
      </div>
    </section>
  );
}
