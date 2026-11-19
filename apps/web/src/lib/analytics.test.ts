import { describe, expect, it, vi } from 'vitest';
import { analyticsEnabled, createAnalytics, type Consent } from './analytics';
import { planFromQuery, plans } from './plans';

const okFetch = () => vi.fn<typeof fetch>(async () => new Response('', { status: 200 }));

describe('analytics adapter', () => {
  it('is a no-op while the key is empty: nothing is sent, whatever the consent', () => {
    const fetchImpl = okFetch();
    const analytics = createAnalytics({
      config: { key: undefined, host: 'https://ph.test' },
      consent: () => 'accepted',
      fetchImpl,
    });
    analytics.track('page_viewed', '/');
    expect(analytics.enabled).toBe(false);
    expect(analyticsEnabled({ key: undefined, host: 'https://ph.test' })).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each<Consent>(['unset', 'declined'])('sends nothing while consent is %s', (consent) => {
    const fetchImpl = okFetch();
    const analytics = createAnalytics({
      config: { key: 'phc_test', host: 'https://ph.test' },
      consent: () => consent,
      fetchImpl,
    });
    analytics.track('early_access_form_sent', '/early-access');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('after consent, sends only the event name, the path and a per-visit id', () => {
    const fetchImpl = okFetch();
    const analytics = createAnalytics({
      config: { key: 'phc_test', host: 'https://ph.test/' },
      consent: () => 'accepted',
      fetchImpl,
      visitId: 'visit-1',
    });
    analytics.track('early_access_form_sent', '/early-access');

    expect(analytics.enabled).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://ph.test/i/v0/e/');
    expect(JSON.parse(String(init?.body))).toEqual({
      api_key: 'phc_test',
      event: 'early_access_form_sent',
      distinct_id: 'visit-1',
      properties: { path: '/early-access', $process_person_profile: false },
    });
  });

  it('never throws when the request fails', () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError('offline');
    });
    const analytics = createAnalytics({
      config: { key: 'phc_test', host: 'https://ph.test' },
      consent: () => 'accepted',
      fetchImpl,
    });
    expect(() => analytics.track('page_viewed', '/')).not.toThrow();
  });
});

describe('plans', () => {
  it('carries the three provisional prices from ADR-0030', () => {
    expect(plans.map((plan) => [plan.id, plan.pricePerMonth])).toEqual([
      ['design-partner', 260],
      ['early-bird', 280],
      ['standard', 400],
    ]);
  });

  it('maps new and old ?plan= values to the contract values', () => {
    expect(planFromQuery('design-partner')).toBe('design-partner');
    expect(planFromQuery('design')).toBe('design-partner');
    expect(planFromQuery('earlybird')).toBe('early-bird');
    expect(planFromQuery('Early-Bird')).toBe('early-bird');
    expect(planFromQuery(['standard', 'x'])).toBe('standard');
    expect(planFromQuery('platinum')).toBeUndefined();
    expect(planFromQuery(undefined)).toBeUndefined();
  });
});
