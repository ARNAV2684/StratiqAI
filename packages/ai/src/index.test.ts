import { describe, it, expect } from 'vitest';
import { AI_PACKAGE } from './index';

describe('@stratiq/ai', () => {
  it('exports its name', () => {
    expect(AI_PACKAGE).toBe('@stratiq/ai');
  });
});
