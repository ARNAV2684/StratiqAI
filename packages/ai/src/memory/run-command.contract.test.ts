// S12.2.3 · The chat route builds the memory commands' reads and writes from `@stratiq/db/memories` and hands
// them to `runMemoryCommand`. This test holds the two shapes together: if the memory store changes shape, this
// file stops type-checking. (A test may import `@stratiq/db/memories`; Nova's own code may not: the import wall
// `ai-reads-saved-runs`.)
import { BODY_MAX, QUOTE_MAX, memoryCommandDeps, type Memory } from '@stratiq/db/memories';
import { describe, expect, it } from 'vitest';
import {
  COMMAND_BODY_MAX,
  COMMAND_QUOTE_MAX,
  type CommandMemory,
  type MemoryCommandDeps,
} from './run-command';

describe('the memory store fits what memory commands use', () => {
  it('memoryCommandDeps returns a MemoryCommandDeps, and a stored memory is a CommandMemory', () => {
    const fits = (input: Parameters<typeof memoryCommandDeps>[0]): MemoryCommandDeps =>
      memoryCommandDeps(input);
    const memory = (m: Memory): CommandMemory => m;
    expect(typeof fits).toBe('function');
    expect(typeof memory).toBe('function');
  });

  it('the length limits are the database’s', () => {
    expect(COMMAND_BODY_MAX).toBe(BODY_MAX);
    expect(COMMAND_QUOTE_MAX).toBe(QUOTE_MAX);
  });

  it('no deps without the signed-in person and company: every write must name them', () => {
    const db = {} as never;
    const ok = memoryCommandDeps({ userDb: db, serverDb: db, companyId: 'c', userId: 'u' });
    expect(ok).toMatchObject({ companyId: 'c', userId: 'u' });
    expect(() => memoryCommandDeps({ userDb: db, serverDb: db, companyId: 'c', userId: '' })).toThrow();
    expect(() => memoryCommandDeps({ userDb: db, serverDb: db, companyId: '', userId: 'u' })).toThrow();
  });
});
