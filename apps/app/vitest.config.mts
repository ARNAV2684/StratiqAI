import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      // The same `@/` shortcut the app uses (see tsconfig.json).
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // `server-only` throws outside a server bundle. Unit tests run server code on purpose.
      'server-only': fileURLToPath(new URL('./src/test/server-only-stub.ts', import.meta.url)),
    },
  },
  test: { include: ['src/**/*.test.ts', 'src/**/*.test.tsx'], passWithNoTests: true },
});
