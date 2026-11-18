import { describe, it, expect } from 'vitest';
/* eslint-disable @typescript-eslint/no-explicit-any -- test doubles read loosely typed payloads */
import { createAnalytics, createErrorReporter, safeProperties, sentryEndpoint } from './monitoring';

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
    const calls: { url: string; body: Record<string, any> }[] = [];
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
    const calls: { url: string; body: Record<string, any> }[] = [];
    const analytics = createAnalytics(
      'phc_key',
      () => 'u1',
      (url, body) => calls.push({ url, body }),
    );
    analytics.track('drill_down', { metric: 'runway', runway_months: 7 });
    expect(calls[0]?.body.properties).toEqual({ metric: 'runway', $process_person_profile: false });
  });
});
