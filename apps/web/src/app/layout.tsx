import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { CookieNotice } from '@/components/cookie-notice';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { analyticsEnabled } from '@/lib/analytics';
import { site, siteUrl } from '@/lib/site';
import { MODE_COOKIE } from '@stratiq/ui/nova/mode-cookie';
import localFont from 'next/font/local';
import './globals.css';

/**
 * Nova's fonts through next/font: preloaded, and a size-matched stand-in shows while they load, so long
 * pages don't jump when the real font arrives (the CI layout-shift check on the legal pages, 21 Nov 2026).
 * Host Grotesk for words, Atkinson Hyperlegible Mono for figures (OFL; licences beside the files).
 */
const hostGrotesk = localFont({
  src: './fonts/host-grotesk-latin-wght-normal.woff2',
  weight: '300 800',
  variable: '--font-host',
  display: 'swap',
});
const atkinsonMono = localFont({
  src: [
    { path: './fonts/atkinson-hyperlegible-mono-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/atkinson-hyperlegible-mono-latin-500-normal.woff2', weight: '500' },
  ],
  variable: '--font-atkinson',
  display: 'swap',
  adjustFontFallback: 'Arial',
});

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
    <html
      lang="en"
      data-mode="light"
      className={`h-full ${hostGrotesk.variable} ${atkinsonMono.variable}`}
      suppressHydrationWarning
    >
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
