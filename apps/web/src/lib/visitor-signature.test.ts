import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { VISITOR_HEADERS, visitorHeaders } from './visitor-signature';

describe('visitorHeaders', () => {
  it('signs the first address in x-forwarded-for with the shared secret', () => {
    const h = visitorHeaders('secret', '203.0.113.9, 10.0.0.1', 1_800_000_000_000);
    expect(h[VISITOR_HEADERS.ip]).toBe('203.0.113.9');
    expect(h[VISITOR_HEADERS.ts]).toBe('1800000000000');
    expect(h[VISITOR_HEADERS.sig]).toBe(
      createHmac('sha256', 'secret').update('1800000000000.203.0.113.9').digest('hex'),
    );
  });

  it('sends nothing without a secret or an address', () => {
    expect(visitorHeaders(undefined, '203.0.113.9')).toEqual({});
    expect(visitorHeaders('', '203.0.113.9')).toEqual({});
    expect(visitorHeaders('secret', null)).toEqual({});
  });
});
