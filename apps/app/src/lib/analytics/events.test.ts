// S9.5.5 · No money in analytics (Arnav, 1 Dec 2026: the seam "No money in analytics"). No event ever
// carries an amount, a name, an email or the words typed in search, whatever it is handed; nothing is sent
// while the switch is off (no key). Expected payloads are written out by hand.
import { describe, expect, it } from 'vitest';
import { createAnalytics } from '@/lib/monitoring';
import {
  eventProperties,
  metricName,
  pageName,
  trackWith,
  visitSourceOf,
  type DashboardEvent,
} from './events';

/** A transport that records what would have been sent. */
function recorder(key: string | undefined) {
  const sent: { url: string; body: Record<string, unknown> }[] = [];
  const a = createAnalytics(
    key,
    () => 'anon-1',
    (url, body) => sent.push({ url, body: body as never }),
  );
  return { a, sent };
}

/** Every event, each handed values that would leak if they got through. */
const LEAKY: DashboardEvent[] = [
  { name: 'page_viewed', page: '/revenue?customer=Juniper%20Bio&mrr=2080000', source: 'own' },
  { name: 'number_opened', page: '/design/app/spending', metric: 'expense_by_vendor:qb:vendor:56' },
  { name: 'full_table_opened', metric: 'mrr_by_customer:cus_Juniper' },
  { name: 'csv_downloaded', metric: 'Ada Lovelace <ada@example.com> $20,800' },
  { name: 'search_used', kind: 'customer' },
  { name: 'numbers_hidden', on: true },
];

const FORBIDDEN_VALUES = /\$|\d{3,}|juniper|ada|@|example|cus_|vendor:|qb:/i;

describe('no money in analytics', () => {
  it('each event carries only its own fields, in their allowed shapes', () => {
    expect(LEAKY.map((e) => [e.name, eventProperties(e)])).toEqual([
      ['page_viewed', { page: '/revenue', source: 'own' }],
      ['number_opened', { page: '/spending', metric: 'expense_by_vendor' }],
      ['full_table_opened', { metric: 'mrr_by_customer' }],
      ['csv_downloaded', { metric: 'other' }],
      ['search_used', { kind: 'customer' }],
      ['numbers_hidden', { on: true }],
    ]);
  });

  it('extra fields handed in are never sent', () => {
    const sneaky = { name: 'numbers_hidden', on: false, amount: 2080000, email: 'ada@example.com' };
    expect(eventProperties(sneaky as DashboardEvent)).toEqual({ on: false });
  });

  it('what is sent holds no figure, name, email or key, and no person profile', () => {
    const { a, sent } = recorder('phc_test_only');
    for (const e of LEAKY) trackWith(a, e);
    expect(sent).toHaveLength(LEAKY.length);
    for (const { body } of sent) {
      const props = body.properties as Record<string, unknown>;
      for (const v of Object.values(props))
        if (typeof v === 'string') expect(v).not.toMatch(FORBIDDEN_VALUES);
      expect(props.$process_person_profile).toBe(false);
      expect(body.distinct_id).toBe('anon-1');
    }
  });

  it('nothing is sent while the switch is off (no key)', () => {
    for (const key of [undefined, '']) {
      const { a, sent } = recorder(key);
      for (const e of LEAKY) trackWith(a, e);
      expect(sent).toEqual([]);
    }
  });

  it('search sends only the kind of result picked, never the words', () => {
    expect(Object.keys(eventProperties({ name: 'search_used', kind: 'ask' }))).toEqual(['kind']);
  });
});

describe('names and sources', () => {
  it('pages are named by the app’s own list, tour prefix left off; anything else is "other"', () => {
    expect(pageName('/command')).toBe('/command');
    expect(pageName('/design/app/forecast')).toBe('/forecast');
    expect(pageName('/design/real-run/rows')).toBe('/rows');
    expect(pageName('/admin/companies/Acme')).toBe('other');
  });

  it('a keyed metric keeps only its name', () => {
    expect(metricName('mrr')).toBe('mrr');
    expect(metricName('mrr_by_plan:price_123')).toBe('mrr_by_plan');
    expect(metricName('MRR; drop table')).toBe('other');
  });

  it('a visit from the email link counts as "email"; anything else as the founder’s own', () => {
    expect(visitSourceOf(new URLSearchParams('from=email'))).toBe('email');
    expect(visitSourceOf(new URLSearchParams('utm_source=email'))).toBe('email');
    expect(visitSourceOf(new URLSearchParams('range=6m'))).toBe('own');
  });
});
