import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@stratiq/ui', '@stratiq/db', '@stratiq/connectors', '@stratiq/billing', '@stratiq/engine', '@stratiq/ai', '@stratiq/jobs'],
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
