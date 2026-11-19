import { describe, expect, it } from 'vitest';
import { createRedactingLogger, redact, REDACTED, type LogLevel } from './redact';
import { fakeLiveKey, fakeTestKey } from '../testing/stub-fetch';

// Built at run time so nothing token-shaped sits in the repo.
const jwt = ['eyJ' + 'a'.repeat(14), 'eyJ' + 'b'.repeat(14), 'c'.repeat(14)].join('.');

describe('redaction', () => {
  it('hides values under sensitive field names, whatever they look like', () => {
    expect(
      redact({
        access_token: 'abc',
        refreshToken: 'def',
        realmId: '4620816365',
        stripe_user_id: 'x',
        Authorization: 'anything',
        count: 3,
        nested: { client_secret: 's', ok: true },
      }),
    ).toEqual({
      access_token: REDACTED,
      refreshToken: REDACTED,
      realmId: REDACTED,
      stripe_user_id: REDACTED,
      Authorization: REDACTED,
      count: 3,
      nested: { client_secret: REDACTED, ok: true },
    });
  });

  it('hides anything shaped like a secret inside free text, URLs and errors', () => {
    const text = [
      `key ${fakeTestKey()} and ${fakeLiveKey()}`,
      'account acct_1QxYz12345 connected',
      'GET https://example.test/cb?code=ac_OneTimeCode1234567&state=abc.def&ok=1',
      `Authorization: Bearer ${jwt}`,
      `token ${jwt} again`,
      `whsec_${'a'.repeat(30)}`,
    ].join('\n');
    const out = redact(text) as string;
    expect(out).not.toMatch(/sk_(test|live)_x/);
    expect(out).not.toContain('acct_1QxYz12345');
    expect(out).not.toContain('ac_OneTimeCode1234567');
    expect(out).not.toContain('abc.def');
    expect(out).not.toContain('eyJ');
    expect(out).not.toContain('whsec_a');
    expect(out).toContain('&ok=1');
    expect(redact(new Error(`boom ${fakeTestKey()}`))).toEqual({
      name: 'Error',
      message: `boom ${REDACTED}`,
    });
  });

  it('handles arrays, nulls and circular objects', () => {
    const loop: Record<string, unknown> = { token: null, list: ['acct_1QxYz12345', 7] };
    loop.self = loop;
    expect(redact(loop)).toEqual({ token: null, list: [REDACTED, 7], self: '[circular]' });
  });
});

describe('redacting logger', () => {
  it('never lets a token, key, account ID or realm ID reach the sink', () => {
    const lines: string[] = [];
    const sink = (level: LogLevel, message: string, meta?: unknown) =>
      lines.push(`${level} ${message} ${meta === undefined ? '' : JSON.stringify(meta)}`);
    const refreshToken = 'opaque-refresh-token-value-123';
    const realmId = '9341453908059321';
    const log = createRedactingLogger(sink).withSecrets([refreshToken, realmId, null]);

    log.info('connected account acct_1QxYz12345', { accountId: 'acct_1QxYz12345', scope: 'read_only' });
    log.warn(`refresh failed for realm ${realmId}`, { refresh_token: refreshToken, attempt: 2 });
    log.error(`token ${refreshToken} rejected`, new Error(`realm ${realmId} with ${fakeTestKey()}`));

    const all = lines.join('\n');
    for (const secret of ['acct_1QxYz12345', refreshToken, realmId, fakeTestKey()])
      expect(all).not.toContain(secret);
    expect(all).toContain('"scope":"read_only"');
    expect(all).toContain('"attempt":2');
    expect(lines).toHaveLength(3);
  });
});
