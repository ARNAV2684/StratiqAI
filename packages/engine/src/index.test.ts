import { describe, it, expect } from 'vitest';
import { ENGINE_PACKAGE } from './index';

describe('@stratiq/engine', () => {
  it('exports its name', () => {
    expect(ENGINE_PACKAGE).toBe('@stratiq/engine');
  });
});
