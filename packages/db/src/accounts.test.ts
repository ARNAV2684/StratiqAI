import { describe, it, expect } from 'vitest';
import {
  DbError,
  effectiveInviteStatus,
  isLeadStatus,
  isPlanCode,
  roleAtLeast,
  safeSearchTerm,
  unwrap,
} from './index';

describe('roles', () => {
  it('ranks owner > admin > member > viewer, like private.has_role', () => {
    expect(roleAtLeast('owner', 'admin')).toBe(true);
    expect(roleAtLeast('admin', 'admin')).toBe(true);
    expect(roleAtLeast('member', 'admin')).toBe(false);
    expect(roleAtLeast('viewer', 'member')).toBe(false);
    expect(roleAtLeast('viewer', 'viewer')).toBe(true);
  });

  it('treats an unknown or missing role as no access', () => {
    expect(roleAtLeast('root', 'viewer')).toBe(false);
    expect(roleAtLeast(null, 'viewer')).toBe(false);
    expect(roleAtLeast(undefined, 'viewer')).toBe(false);
  });

  it('recognises the stored values', () => {
    expect(isLeadStatus('closed-won')).toBe(true);
    expect(isLeadStatus('won')).toBe(false);
    expect(isPlanCode('early-bird')).toBe(true);
    expect(isPlanCode(42)).toBe(false);
  });
});

describe('unwrap', () => {
  it('returns the data', () => {
    expect(unwrap('op', { data: [1], error: null })).toEqual([1]);
  });

  it('throws a DbError that names the operation', () => {
    expect(() => unwrap('listLeads', { data: null, error: { message: 'denied', code: '42501' } })).toThrow(
      DbError,
    );
    expect(() => unwrap('listLeads', { data: null, error: { message: 'denied' } })).toThrow(
      'listLeads: denied',
    );
  });
});

describe('safeSearchTerm', () => {
  it('removes filter and pattern characters', () => {
    expect(safeSearchTerm('  acme, (inc)%_*  ')).toBe('acme inc');
    expect(safeSearchTerm('a'.repeat(200))).toHaveLength(80);
  });
});

describe('effectiveInviteStatus', () => {
  const now = new Date('2026-11-20T12:00:00Z');
  const base = { status: 'pending', expires_at: '2026-11-27T12:00:00Z', sent_at: '2026-11-20T11:00:00Z' };

  it('is pending while it is open and sent', () => {
    expect(effectiveInviteStatus(base, now)).toBe('pending');
  });
  it('is not-sent until the email has gone out', () => {
    expect(effectiveInviteStatus({ ...base, sent_at: null }, now)).toBe('not-sent');
  });
  it('reads as expired once its date has passed', () => {
    expect(effectiveInviteStatus({ ...base, expires_at: '2026-11-20T11:59:59Z' }, now)).toBe('expired');
  });
  it('keeps a final status', () => {
    expect(
      effectiveInviteStatus({ ...base, status: 'accepted', expires_at: '2026-01-01T00:00:00Z' }, now),
    ).toBe('accepted');
    expect(effectiveInviteStatus({ ...base, status: 'cancelled' }, now)).toBe('cancelled');
  });
});
