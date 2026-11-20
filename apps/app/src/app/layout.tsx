import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Script from 'next/script';
import { MODE_SCRIPT } from '@stratiq/ui/nova';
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
 * first with Graphite (dark) one click away. The mode is set before paint, so a dark choice never flashes.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-mode="light" suppressHydrationWarning>
      <body>
        <Script id="nova-mode" strategy="beforeInteractive">
          {MODE_SCRIPT}
        </Script>
        {children}
      </body>
    </html>
  );
}
