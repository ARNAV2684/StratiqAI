import type { NextConfig } from 'next';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// One .env.local at the repo root serves both apps and every script.
// Values already in the environment win, so CI and `pnpm dev` can override the file.
const rootEnv = path.join(__dirname, '..', '..', '.env.local');
if (existsSync(rootEnv)) {
  for (const line of readFileSync(rootEnv, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[1] && process.env[m[1]] === undefined) process.env[m[1]] = m[2] ?? '';
  }
}

/**
 * Where every address of the old (Framer) site goes. The table is docs/website/url-plan.md;
 * change both together. Tested by e2e/web-redirects.spec.ts.
 *
 * permanent: true  → 308. The page has moved for good.
 * permanent: false → 307. The owner still has a decision to make about that page.
 * Query strings are passed through, so old links like /getearlyaccess?plan=design keep working.
 */
const siteRedirects = [
  // Renamed pages.
  { source: '/platform', destination: '/product', permanent: true },
  { source: '/getearlyaccess', destination: '/early-access', permanent: true },
  { source: '/privacypolicy', destination: '/legal/privacy', permanent: true },
  { source: '/termsofservice', destination: '/legal/terms', permanent: true },
  { source: '/cookiepolicy', destination: '/legal/cookies', permanent: true },
  { source: '/thanks', destination: '/early-access', permanent: true },

  // Pages the new site does not have. Temporary until the owner decides what happens to them.
  { source: '/eula', destination: '/legal/terms', permanent: false },
  { source: '/simulator', destination: '/product', permanent: false },
  { source: '/sample-report', destination: '/product', permanent: false },

  // Blog posts held back because they describe features version 1 does not have
  // (content/blog/*.md with "status: held"). Temporary: they may come back at the same address.
  { source: '/blog/smart-funding-ai-capital-stack', destination: '/blog', permanent: false },
  { source: '/blog/cash-flow-score', destination: '/blog', permanent: false },
  { source: '/blog/ai-native-finance-tools', destination: '/blog', permanent: false },

  // Likely guesses.
  { source: '/contact', destination: '/early-access', permanent: true },
  { source: '/get-early-access', destination: '/early-access', permanent: true },
  { source: '/privacy', destination: '/legal/privacy', permanent: true },
  { source: '/terms', destination: '/legal/terms', permanent: true },
  { source: '/cookies', destination: '/legal/cookies', permanent: true },
];

const nextConfig: NextConfig = {
  // Browser console messages are not forwarded to the dev server; each write to the dev log looked like a
  // change and reloaded the page in a loop (lesson E24).
  logging: { browserToTerminal: false },
  async redirects() {
    return siteRedirects;
  },
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@stratiq/ui', '@stratiq/mock-run'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
