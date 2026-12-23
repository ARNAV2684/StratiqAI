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

// Security headers on every response (pre-deploy hardening, 18 Dec 2026). No full script CSP yet: Next's inline
// scripts would need nonces first. These close clickjacking, MIME sniffing, referrer leaks and plain-HTTP visits.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
];

const nextConfig: NextConfig = {
  // Don't announce the framework in every response.
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Browser console messages are not forwarded to the dev server: each one was written to the dev log and
  // looked like a change, so every page reloaded in a loop (lesson E24).
  logging: { browserToTerminal: false },
  // The earlier rooms (S1.5) forward to Nova's pages (S2.2.4); their old pages are kept in (app)/_legacy.
  async redirects() {
    return [
      { source: '/home', destination: '/command', permanent: false },
      { source: '/cash', destination: '/forecast', permanent: false },
      { source: '/scenarios', destination: '/lab', permanent: false },
      { source: '/actions', destination: '/alerts', permanent: false },
      // The Visual Lab's charts moved onto their pages on 10 Dec 2026 (Arnav: "Visual Labs: remove section").
      { source: '/visuals', destination: '/command', permanent: false },
    ];
  },
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: [
    '@stratiq/ui',
    '@stratiq/connectors',
    '@stratiq/db',
    '@stratiq/billing',
    '@stratiq/engine',
    '@stratiq/jobs',
    '@stratiq/email',
    '@stratiq/mock-run',
    '@stratiq/ai',
  ],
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
