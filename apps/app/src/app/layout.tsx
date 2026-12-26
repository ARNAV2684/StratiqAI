import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { MODE_COOKIE, modeFrom } from '@stratiq/ui/nova/mode-cookie';
import { GRAPHICS_COOKIE, graphicsFrom } from '@/lib/shell/background';
import { HIDE_COOKIE, HIDE_NUMBERS_CSS, hiddenFrom } from '@/lib/shell/hide-numbers';
import { RATE_DIGITS_COOKIE, rateDigitsFrom } from '@/lib/shell/rate-digits';
import { RateDigitsProvider } from '@/components/nova/shell/rate-digits';
import '@fontsource-variable/onest';
import '@fontsource-variable/host-grotesk';
import './globals.css';

export const metadata: Metadata = {
  title: 'StratiqAI',
  description: 'Your numbers, your runway, and Nova, your AI CFO.',
};

/**
 * The redesign's look (8 Dec 2026): Glass (light, in Onest) first, with Nova (dark, in Host Grotesk) one click
 * away. The server reads the remembered mode from a cookie and sets it
 * on <html>, so a dark choice never flashes and no script is needed.
 *
 * "Hide numbers" (S9.1.4) works the same way: the remembered choice is set on <html> before the page paints,
 * so a page opened while sharing a screen never flashes its numbers. So do the background graphics.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const mode = modeFrom(jar.get(MODE_COOKIE)?.value);
  const hideNumbers = hiddenFrom(jar.get(HIDE_COOKIE)?.value);
  const graphics = graphicsFrom(jar.get(GRAPHICS_COOKIE)?.value);
  // Polish item 8: decimal places on growth rates, remembered the same way.
  const rateDigits = rateDigitsFrom(jar.get(RATE_DIGITS_COOKIE)?.value);
  return (
    <html
      lang="en"
      data-mode={mode}
      data-hide-numbers={hideNumbers ? '' : undefined}
      data-graphics={graphics ? undefined : 'off'}
      suppressHydrationWarning
    >
      <head>
        <style>{HIDE_NUMBERS_CSS}</style>
      </head>
      <body>
        <RateDigitsProvider initial={rateDigits}>{children}</RateDigitsProvider>
      </body>
    </html>
  );
}
