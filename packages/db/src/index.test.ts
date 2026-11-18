import { describe, it, expect } from 'vitest';
import { DB_PACKAGE } from './index';

describe('@stratiq/db', () => {
  it('exports its name', () => {
    expect(DB_PACKAGE).toBe('@stratiq/db');
  });
});
