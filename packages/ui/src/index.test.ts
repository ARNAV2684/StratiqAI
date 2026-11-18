import { describe, it, expect } from 'vitest';
import { UI_PACKAGE } from './index';

describe('@stratiq/ui', () => {
  it('exports its name', () => {
    expect(UI_PACKAGE).toBe('@stratiq/ui');
  });
});
