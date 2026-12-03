import { describe, expect, it } from 'vitest';
import { reconcile, type ListedItem } from './reconcile';
import { RULES } from './rules';
import type { Finding } from './types';

const ALL = new Set(Object.keys(RULES));

function found(rule: string, key: string, message = 'message'): Finding {
  return {
    rule,
    ruleVersion: 1,
    priority: 'medium',
    key: `${rule}:${key}`,
    title: 'title',
    message,
    fix: 'fix',
    view: { kind: 'page', page: 'connections' },
    inEmail: true,
  };
}

function listed(id: string, rule: string, key: string, status: ListedItem['status']): ListedItem {
  return { id, rule, key: `${rule}:${key}`, status };
}

describe('reconcile (S13.2.2, one problem, one item)', () => {
  it('opens an item for a problem with none on the list', () => {
    const f = found('possible_duplicate', '1310');
    expect(reconcile([], [f], ALL)).toEqual({ open: [f], refresh: [], resolve: [] });
  });

  it('never opens a second item while one is open: it refreshes the open one', () => {
    const f = found('non_usd_left_out', 'company', '3 records are left out');
    const items = [listed('a', 'non_usd_left_out', 'company', 'open')];
    expect(reconcile(items, [f], ALL)).toEqual({ open: [], refresh: [{ id: 'a', finding: f }], resolve: [] });
  });

  it('never opens a second item while one is dismissed, and leaves it dismissed', () => {
    const f = found('customer_concentration', 'company');
    const items = [listed('a', 'customer_concentration', 'company', 'dismissed')];
    const changes = reconcile(items, [f], ALL);
    expect(changes.open).toEqual([]);
    expect(changes.refresh).toEqual([{ id: 'a', finding: f }]);
    expect(changes.resolve).toEqual([]);
  });

  it('closes an open item as resolved when the checks no longer find its problem', () => {
    const items = [listed('a', 'possible_duplicate', '1310', 'open')];
    expect(reconcile(items, [], ALL)).toEqual({ open: [], refresh: [], resolve: ['a'] });
  });

  it('closes a dismissed item as resolved when its problem goes away (Arnav, 3 Dec)', () => {
    const items = [listed('a', 'possible_duplicate', '1310', 'dismissed')];
    expect(reconcile(items, [], ALL).resolve).toEqual(['a']);
  });

  it('opens a new item when a resolved problem comes back (Arnav, 3 Dec)', () => {
    const f = found('possible_duplicate', '1310');
    const items = [listed('old', 'possible_duplicate', '1310', 'resolved')];
    expect(reconcile(items, [f], ALL)).toEqual({ open: [f], refresh: [], resolve: [] });
  });

  it('only closes items of the rules that ran', () => {
    const items = [
      listed('a', 'possible_duplicate', '1310', 'open'),
      listed('b', 'engine_run_failed', 'company', 'open'),
    ];
    const changes = reconcile(items, [], new Set(['engine_run_failed']));
    expect(changes.resolve).toEqual(['b']);
  });

  it('refuses a finding of a rule that did not run', () => {
    expect(() =>
      reconcile([], [found('possible_duplicate', '1310')], new Set(['engine_run_failed'])),
    ).toThrow(/did not run/);
  });

  it('never closes runway_moved by itself (checks.md: "Closes itself: No")', () => {
    const items = [listed('a', 'runway_moved', '2027-03:2027-05', 'open')];
    expect(reconcile(items, [], new Set([...ALL, 'runway_moved'])).resolve).toEqual([]);
  });

  it('keeps one item per problem if a rule repeats a finding', () => {
    const f = found('possible_duplicate', '1310');
    expect(reconcile([], [f, { ...f }], ALL).open).toHaveLength(1);
  });

  it('handles a mixed list in one pass', () => {
    const items = [
      listed('a', 'possible_duplicate', '1310', 'open'),
      listed('b', 'setup_entry', 'company', 'dismissed'),
      listed('c', 'revenue_gap', '2025-11', 'open'),
      listed('d', 'good_news', 'cost:x', 'resolved'),
    ];
    const findings = [
      found('possible_duplicate', '1310'),
      found('setup_entry', 'company'),
      found('good_news', 'cost:x'),
    ];
    const changes = reconcile(items, findings, ALL);
    expect(changes.open.map((f) => f.key)).toEqual(['good_news:cost:x']);
    expect(changes.refresh.map((r) => r.id)).toEqual(['a', 'b']);
    expect(changes.resolve).toEqual(['c']);
  });
});
