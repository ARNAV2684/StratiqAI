// S11.6.3 · Which changes run Nova's question bank in CI: those that can change what Nova answers.
import { describe, expect, it } from 'vitest';
import { touchesNova } from './touches-nova.mjs';

describe('touchesNova (S11.6.3)', () => {
  it("runs the bank for Nova's own code: the prompt, the tools, the checker, the bank and its scripts", () => {
    expect(touchesNova(['packages/ai/src/prompts/system.v2.md'])).toBe(true);
    expect(touchesNova(['packages/ai/src/tools/toolset.ts'])).toBe(true);
    expect(touchesNova(['packages/ai/src/checker/check.ts'])).toBe(true);
    expect(touchesNova(['packages/ai/eval/questions.ts'])).toBe(true);
    expect(touchesNova(['scripts/ai/eval.mts'])).toBe(true);
  });

  it('runs it for what feeds Nova its numbers: the engine, the read API, the practice company and the answer key', () => {
    expect(touchesNova(['packages/engine/src/core.ts'])).toBe(true);
    expect(touchesNova(['packages/db/src/engine-runs/read.ts'])).toBe(true);
    expect(touchesNova(['fixtures/practice-company/canonical/qb_ledger_lines.json'])).toBe(true);
    expect(touchesNova(['docs/data/answer-key.csv'])).toBe(true);
  });

  it('runs it when the CI file itself changes, so a change to the step is proved on its own PR', () => {
    expect(touchesNova(['.github/workflows/ci.yml'])).toBe(true);
  });

  it('runs it when the libraries or the root scripts change (a new library version can move an answer)', () => {
    expect(touchesNova(['pnpm-lock.yaml'])).toBe(true);
    expect(touchesNova(['package.json'])).toBe(true);
    expect(touchesNova(['apps/app/package.json'])).toBe(false);
  });

  it('skips it for changes that cannot change an answer: screens, other database code, plan docs', () => {
    expect(touchesNova(['apps/app/src/app/(app)/home/page.tsx', 'packages/ui/src/nova/figures.tsx'])).toBe(
      false,
    );
    expect(touchesNova(['packages/db/src/decisions/store.ts'])).toBe(false);
    expect(touchesNova(['docs/plan/sprints/S11-grounded-ai-cfo-chat.md', 'docs/ai/eval.md'])).toBe(false);
    expect(touchesNova([])).toBe(false);
  });

  it('reads Windows-style paths the same way', () => {
    expect(touchesNova(['packages\\ai\\src\\pipeline\\ask.ts'])).toBe(true);
  });
});
