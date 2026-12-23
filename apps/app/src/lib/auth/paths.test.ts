import { describe, it, expect } from 'vitest';
import { areaOf, safeNext, signInPathFor } from './paths';

describe('areaOf', () => {
  it('knows the rooms of the app', () => {
    expect(areaOf('/command')).toBe('app');
    expect(areaOf('/health-check')).toBe('app');
    expect(areaOf('/home')).toBe('app'); // redirects to /command
    expect(areaOf('/settings/team')).toBe('app');
    expect(areaOf('/accept-invites')).toBe('app'); // SEC2.E: needs a login
    expect(areaOf('/two-step')).toBe('app'); // SEC3.A: needs a login
    expect(areaOf('/onboarding/company')).toBe('onboarding');
    expect(areaOf('/admin')).toBe('admin');
    expect(areaOf('/admin/leads/123')).toBe('admin');
  });

  it('leaves the sign-in pages, the root and the design lane public', () => {
    for (const p of [
      '/',
      '/sign-in',
      '/sign-in/code',
      '/admin/sign-in',
      '/set-password',
      '/health',
      '/design',
      '/prototype/x',
      '/homepage',
    ])
      expect(areaOf(p)).toBe('public');
  });
});

describe('safeNext', () => {
  it('keeps paths inside the app', () => {
    expect(safeNext('/settings/team')).toBe('/settings/team');
    expect(safeNext('/admin/leads?status=new')).toBe('/admin/leads?status=new');
  });

  it('drops anything that could leave the app', () => {
    for (const bad of [
      'https://evil.test',
      '//evil.test',
      '/\\evil.test',
      'home',
      '',
      '/a b',
      '/x?u=http://e.test',
      null,
      42,
    ])
      expect(safeNext(bad)).toBeNull();
  });

  it('never points back into the auth routes or the API', () => {
    expect(safeNext('/auth/confirm?token_hash=x')).toBeNull();
    expect(safeNext('/api/leads')).toBeNull();
  });
});

describe('signInPathFor', () => {
  it('sends clients and staff to their own sign-in page', () => {
    expect(signInPathFor('/command')).toBe('/sign-in?next=%2Fcommand');
    expect(signInPathFor('/admin/leads', '?status=new')).toBe(
      '/admin/sign-in?next=%2Fadmin%2Fleads%3Fstatus%3Dnew',
    );
  });
});
