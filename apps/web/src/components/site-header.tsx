import Link from 'next/link';
import { headerLinks, site } from '@/lib/site';

/**
 * Wordmark, five links and one button. On a phone the links sit in a native <details>,
 * so the menu opens without any JavaScript.
 */
export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="container-page flex min-h-16 items-center justify-between gap-4 py-2">
        <Link href="/" className="text-lg font-semibold tracking-tight" aria-label={`${site.name} home`}>
          {site.name}
        </Link>

        <nav aria-label="Main" className="flex items-center gap-2 md:gap-6">
          <ul className="hidden items-center gap-6 md:flex">
            {headerLinks.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="py-2 text-[0.9375rem] font-medium hover:text-accent">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <Link href="/early-access" className="btn btn-primary">
            Get early access
          </Link>

          <details className="menu relative md:hidden">
            <summary className="btn btn-quiet">Menu</summary>
            <ul className="absolute right-0 z-20 mt-2 w-56 rounded-card border border-line bg-surface p-2 shadow-lg">
              {headerLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="block rounded-md px-3 py-3 font-medium hover:bg-page">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/about" className="block rounded-md px-3 py-3 font-medium hover:bg-page">
                  About
                </Link>
              </li>
            </ul>
          </details>
        </nav>
      </div>
    </header>
  );
}
