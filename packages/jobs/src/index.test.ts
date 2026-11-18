import { describe, it, expect } from 'vitest';
import { JOBS_PACKAGE } from './index';

describe('@stratiq/jobs', () => {
  it('exports its name', () => {
    expect(JOBS_PACKAGE).toBe('@stratiq/jobs');
  });
});
