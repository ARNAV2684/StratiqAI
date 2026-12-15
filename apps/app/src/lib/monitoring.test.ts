import { describe, it, expect } from 'vitest';
/* eslint-disable @typescript-eslint/no-explicit-any -- test doubles read loosely typed payloads */
import {
  createAnalytics,
  createErrorReporter,
  safeProperties,
  scrubText,
  sentryEndpoint,
} from './monitoring';

describe('monitoring adapters', () => {
  it('do nothing while their keys are empty', () => {
    const calls: unknown[] = [];
    const errors = createErrorReporter(undefined, (...a) => calls.push(a));
    const analytics = createAnalytics(
      undefined,
      () => 'u1',
      (...a) => calls.push(a),
    );
    errors.capture(new Error('boom'));
    analytics.track('page_view');
    expect(errors.enabled).toBe(false);
    expect(analytics.enabled).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it('a test error is sent when error monitoring is switched on', () => {
    const calls: { url: string; body: any }[] = [];
    const errors = createErrorReporter('https://abc@o1.ingest.sentry.io/42', (url, body) =>
      calls.push({ url, body }),
    );
    errors.capture(new Error('test error'), { route: '/health' });
    expect(errors.enabled).toBe(true);
    expect(calls[0]?.url).toContain('/api/42/store/');
    expect(calls[0]?.body.exception.values[0].value).toBe('test error');
  });

  it('parses a Sentry DSN and rejects a bad one', () => {
    expect(sentryEndpoint('https://abc@o1.ingest.sentry.io/42')).toBe(
      'https://o1.ingest.sentry.io/api/42/store/?sentry_key=abc&sentry_version=7',
    );
    expect(sentryEndpoint('nonsense')).toBeNull();
  });

  it('never sends financial values or personal data in analytics', () => {
    expect(
      safeProperties({ page: 'home', mrr: 17200, cash_balance: 5, founder_email: 'a@b.c', drilldowns: 2 }),
    ).toEqual({
      page: 'home',
      drilldowns: 2,
    });
    const calls: { url: string; body: any }[] = [];
    const analytics = createAnalytics(
      'phc_key',
      () => 'u1',
      (url, body) => calls.push({ url, body }),
    );
    analytics.track('drill_down', { metric: 'runway', runway_months: 7 });
    expect(calls[0]?.body.properties).toEqual({ metric: 'runway', $process_person_profile: false });
  });
});

describe('error monitoring sends no financial data, emails or tokens (security sprint SEC1.F)', () => {
  const send = (error: unknown, context?: Record<string, string | number | boolean>) => {
    const calls: { url: string; body: any }[] = [];
    createErrorReporter('https://abc@o1.ingest.sentry.io/42', (url, body) =>
      calls.push({ url, body }),
    ).capture(error, context);
    return calls[0]!.body;
  };

  it('removes amounts, emails and tokens from the message', () => {
    // Fake key and token, built from pieces so the repo's own secret scan doesn't mistake them for real ones.
    const fakeKey = ['sk', 'live', 'abcDEF1234567890xyz'].join('_');
    const fakeToken = ['eyJhbGciOi', 'eyJzdWIiOiIxMjM0', 'c2lnbmF0dXJlLXZhbHVl'].join('.');
    const body = send(
      new Error(
        `insert failed: Key (email)=(founder@acme.com) amount $12,345.67 balance 98765 key ${fakeKey} token ${fakeToken}`,
      ),
    );
    const message: string = body.exception.values[0].value;
    expect(message).not.toMatch(/founder@acme\.com|12,345|98765|sk_live_|eyJhbGci/);
    expect(message).toContain('[email]');
    expect(message).toContain('[amount]');
    expect(message).toContain('[secret]');
    expect(message).toContain('insert failed');
  });

  it('keeps short numbers, error names and a readable length', () => {
    expect(scrubText('step 3 of 12 failed with code 42')).toBe('step 3 of 12 failed with code 42');
    expect(scrubText('x'.repeat(1000)).length).toBeLessThanOrEqual(300);
    expect(send(new TypeError('bad')).exception.values[0].type).toBe('TypeError');
  });

  it('drops financial or personal tags, scrubs the rest, and leaves the query string off a path', () => {
    const body = send(new Error('boom'), {
      path: '/api/connect/quickbooks/callback?code=abc123&state=xyz',
      method: 'GET',
      cash: 1200,
      email: 'a@b.co',
      where: 'nova-ask for a@b.co',
    });
    expect(body.tags).toEqual({
      path: '/api/connect/quickbooks/callback',
      method: 'GET',
      where: 'nova-ask for [email]',
    });
  });
});
