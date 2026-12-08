import { mergeConfig, defineConfig } from 'vitest/config';
import base from './vitest.config.mjs';

/** Only for `scripts/redesign/README.md`, step "freeze": reads one test company's saved run. Never in CI. */
const config = mergeConfig(base, defineConfig({ test: { testTimeout: 120_000 } }));
config.test!.include = ['src/redesign/freeze-run.capture.ts'];
export default config;
