import Link from 'next/link';
import { footerColumns, site } from '@/lib/site';

export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-paper-2">
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="text-lg font-medium tracking-[-0.02em]">{site.name}</p>
            <p className="mt-2 max-w-xs text-sm text-ink-2">{site.headline}</p>
            <p className="muted mt-4 text-sm">StratiqAI is in early access.</p>
          </div>

          {footerColumns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="label">{column.title}</h2>
              <ul className="mt-3 space-y-1">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {'external' in link && link.external ? (
                      <a
                        href={link.href}
                        className="inline-block py-1.5 text-sm text-ink-2 hover:text-ink"
                        rel="noopener"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="inline-block py-1.5 text-sm text-ink-2 hover:text-ink"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="muted mt-10 space-y-2 border-t border-line pt-6 text-sm">
          <p>
            © 2026 {site.legalEntity}, {site.legalPlace}. {site.name} is a product of {site.legalEntity}.
          </p>
          <p>
            QuickBooks and Stripe are trademarks of their owners. {site.name} is not affiliated with or
            endorsed by either.
          </p>
        </div>
      </div>
    </footer>
  );
}
