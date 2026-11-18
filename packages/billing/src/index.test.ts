import { describe, it, expect } from 'vitest';
import { BILLING_PACKAGE } from './index';

describe('@stratiq/billing', () => {
  it('exports its name', () => {
    expect(BILLING_PACKAGE).toBe('@stratiq/billing');
  });
});
