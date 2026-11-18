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

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: [
    '@stratiq/ui',
    '@stratiq/db',
    '@stratiq/connectors',
    '@stratiq/billing',
    '@stratiq/engine',
    '@stratiq/ai',
    '@stratiq/jobs',
    '@stratiq/email',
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
