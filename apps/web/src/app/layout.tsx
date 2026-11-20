import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { CookieNotice } from '@/components/cookie-notice';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { analyticsEnabled } from '@/lib/analytics';
import { site, siteUrl } from '@/lib/site';
import { MODE_COOKIE } from '@stratiq/ui/nova/mode-cookie';
import '@fontsource-variable/host-grotesk';
import '@fontsource/atkinson-hyperlegible-mono/400.css';
import '@fontsource/atkinson-hyperlegible-mono/500.css';
import './globals.css';

/**
 * Nova's look (S2.4): Paper first, Graphite one click away. The website's pages are static, so the
 * remembered choice is read by a one-line script before the page paints (no flash, no server work).
 */
const MODE_SCRIPT = `document.documentElement.dataset.mode=/(?:^|; )${MODE_COOKIE}=dark/.test(document.cookie)?'dark':'light'`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'StratiqAI · An AI CFO that remembers your decisions',
    template: `%s · ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  openGraph: { type: 'website', siteName: site.name, locale: 'en_US' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f7fa' },
    { media: '(prefers-color-scheme: dark)', color: '#16181d' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-mode="light" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MODE_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a href="#content" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <main id="content" className="flex-1" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter />
        {analyticsEnabled() ? <CookieNotice /> : null}
      </body>
    </html>
  );
}
