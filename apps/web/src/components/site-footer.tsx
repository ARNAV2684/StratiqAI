import Link from 'next/link';
import { footerColumns, site } from '@/lib/site';

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="text-lg font-semibold tracking-tight">{site.name}</p>
            <p className="muted mt-2 max-w-xs text-[0.9375rem]">{site.headline}</p>
            <p className="muted mt-4 text-sm">StratiqAI is in early access.</p>
          </div>

          {footerColumns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-sm font-semibold">{column.title}</h2>
              <ul className="mt-3 space-y-1">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {'external' in link && link.external ? (
                      <a
                        href={link.href}
                        className="muted inline-block py-1.5 text-[0.9375rem] hover:text-ink"
                        rel="noopener"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="muted inline-block py-1.5 text-[0.9375rem] hover:text-ink"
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
