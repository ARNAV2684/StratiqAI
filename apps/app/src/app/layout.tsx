import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { MODE_COOKIE, modeFrom } from '@stratiq/ui/nova/mode-cookie';
import { HIDE_COOKIE, HIDE_NUMBERS_CSS, hiddenFrom } from '@/lib/shell/hide-numbers';
import '@fontsource-variable/host-grotesk';
import '@fontsource/atkinson-hyperlegible-mono/400.css';
import '@fontsource/atkinson-hyperlegible-mono/500.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'StratiqAI',
  description: 'Your numbers, your runway, and Nova, your AI CFO.',
};

/**
 * Nova's look (S2.2.2): Host Grotesk for words, Atkinson Hyperlegible Mono for figures, Paper (light)
 * first with Graphite (dark) one click away. The server reads the remembered mode from a cookie and sets it
 * on <html>, so a dark choice never flashes and no script is needed.
 *
 * "Hide numbers" (S9.1.4) works the same way: the remembered choice is set on <html> before the page paints,
 * so a page opened while sharing a screen never flashes its numbers.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const mode = modeFrom(jar.get(MODE_COOKIE)?.value);
  const hideNumbers = hiddenFrom(jar.get(HIDE_COOKIE)?.value);
  return (
    <html
      lang="en"
      data-mode={mode}
      data-hide-numbers={hideNumbers ? '' : undefined}
      suppressHydrationWarning
    >
      <head>
        <style>{HIDE_NUMBERS_CSS}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
