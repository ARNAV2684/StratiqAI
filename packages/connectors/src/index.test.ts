import { describe, it, expect } from 'vitest';
import { CONNECTORS_PACKAGE } from './index';

describe('@stratiq/connectors', () => {
  it('exports its name', () => {
    expect(CONNECTORS_PACKAGE).toBe('@stratiq/connectors');
  });
});
