import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ModeSwitch } from '@/components/mode-switch';
import { announcement, appUrl, headerLinks, site } from '@/lib/site';

/**
 * The header in Nova's look (S2.4): the announcement bar (S2.7.9) when it's on, then a sticky bar with the
 * wordmark, the page links, the Paper/Graphite switch, "Sign in" and "Get early access". On a phone the
 * links sit in a native <details>, so the menu opens without any JavaScript.
 */
export function SiteHeader() {
  return (
    <>
      {announcement.on ? (
        <aside aria-label="Announcement" className="border-b border-rule bg-paper-3 text-sm">
          <p className="container-page flex min-h-10 flex-wrap items-center justify-center gap-x-sm gap-y-2xs py-2xs text-center text-ink-2">
            <span>{announcement.text}</span>
            <Link
              href={announcement.href}
              className="inline-flex items-center gap-2xs font-medium text-accent underline-offset-4 hover:underline"
            >
              {announcement.cta} <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </p>
        </aside>
      ) : null}
      <header className="sticky top-0 z-nav border-b border-rule bg-paper/85 backdrop-blur-md">
        <div className="container-page flex min-h-16 items-center justify-between gap-md">
          <Link
            href="/"
            className="text-lg font-medium tracking-[-0.02em] text-ink"
            aria-label={`${site.name} home`}
          >
            {site.name}
          </Link>

          <nav aria-label="Main" className="flex items-center gap-xs md:gap-md">
            <ul className="hidden items-center gap-lg lg:flex">
              {headerLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="py-xs text-sm text-ink-2 hover:text-ink">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ModeSwitch />
            <a href={`${appUrl}/sign-in`} className="btn btn-quiet hidden sm:inline-flex">
              Sign in
            </a>
            <Link href="/early-access" className="btn btn-primary">
              Get early access
            </Link>

            <details className="menu relative lg:hidden">
              <summary className="btn">Menu</summary>
              <ul className="absolute right-0 z-dropdown mt-xs w-56 rounded-card border border-rule bg-paper-2 p-xs shadow-lg">
                {headerLinks.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="block rounded-[6px] px-sm py-sm hover:bg-paper-3">
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/about" className="block rounded-[6px] px-sm py-sm hover:bg-paper-3">
                    About
                  </Link>
                </li>
                <li>
                  <a href={`${appUrl}/sign-in`} className="block rounded-[6px] px-sm py-sm hover:bg-paper-3">
                    Sign in
                  </a>
                </li>
              </ul>
            </details>
          </nav>
        </div>
      </header>
    </>
  );
}
