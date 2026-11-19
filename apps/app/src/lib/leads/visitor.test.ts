import { describe, expect, it } from 'vitest';
import { VISITOR_HEADERS, VISITOR_MAX_AGE_MS, signVisitor, trustedVisitorIp } from './visitor';

const secret = 'test-secret-not-real';
const now = 1_800_000_000_000;

function headers(values: Record<string, string>) {
  return (name: string) => values[name] ?? null;
}

function signed(ip: string, ts = now, key = secret) {
  return headers({
    [VISITOR_HEADERS.ip]: ip,
    [VISITOR_HEADERS.ts]: String(ts),
    [VISITOR_HEADERS.sig]: signVisitor(key, ip, ts),
  });
}

describe('trustedVisitorIp', () => {
  it('trusts a fresh address signed with the shared secret', () => {
    expect(trustedVisitorIp(signed('203.0.113.9'), secret, now)).toBe('203.0.113.9');
  });

  it('refuses a signature made with another secret', () => {
    expect(trustedVisitorIp(signed('203.0.113.9', now, 'other'), secret, now)).toBeNull();
  });

  it('refuses an address changed after signing', () => {
    const get = signed('203.0.113.9');
    const tampered = (name: string) => (name === VISITOR_HEADERS.ip ? '198.51.100.1' : get(name));
    expect(trustedVisitorIp(tampered, secret, now)).toBeNull();
  });

  it('refuses an old signature', () => {
    expect(trustedVisitorIp(signed('203.0.113.9', now - VISITOR_MAX_AGE_MS - 1), secret, now)).toBeNull();
  });

  it('refuses everything when the app has no secret', () => {
    expect(trustedVisitorIp(signed('203.0.113.9'), undefined, now)).toBeNull();
    expect(trustedVisitorIp(signed('203.0.113.9'), '', now)).toBeNull();
  });

  it('refuses missing or malformed headers', () => {
    expect(trustedVisitorIp(headers({}), secret, now)).toBeNull();
    expect(
      trustedVisitorIp(
        headers({
          [VISITOR_HEADERS.ip]: '1.2.3.4',
          [VISITOR_HEADERS.ts]: String(now),
          [VISITOR_HEADERS.sig]: 'zz',
        }),
        secret,
        now,
      ),
    ).toBeNull();
  });
});
