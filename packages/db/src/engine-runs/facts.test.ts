// S9 piece G (S9.6.3, S9.6.7) · The engine's saved insight and AI-and-cloud rows, read into the shapes the
// screens show (Arnav, 2 Dec 2026: the seam "Real facts match the run"). Every figure is a saved row's value,
// copied; nothing is added up. The rows below are shaped like the practice run's saved rows
// (practice-run.generated.ts); their figures are made up for the test.
import { describe, expect, it } from 'vitest';
import { aiCloudSpendFrom, insightsFrom } from './facts';
import type { SavedResult } from './read';

const r = (metric: string, period: string, value: number | null, unit: string, label = ''): SavedResult => ({
  metric,
  period,
  scenario: '',
  value,
  unit: unit as SavedResult['unit'],
  label,
});

const SPENDING: SavedResult[] = [
  r('insight_spending_total', '2026-10', 9147209, 'cents'),
  r('insight_spending_previous_total', '2026-09', 9381709, 'cents'),
  r('insight_spending_change', '2026-10', -234500, 'cents'),
  r('insight_spending_change_bp', '2026-10', -250, 'bp'),
  r('insight_spending_in_flight', '2026-10', 0, 'flag'),
  r('insight_spending_mover:qb:vendor:207', '2026-10', 97700, 'cents', 'Northgate Contracting'),
  r('insight_spending_mover_rank:qb:vendor:207', '2026-10', 1, 'count', 'Northgate Contracting'),
  r('insight_spending_mover_bp:qb:vendor:207', '2026-10', 1274, 'bp', 'Northgate Contracting'),
  r('insight_spending_mover_previous:qb:vendor:207', '2026-09', 767100, 'cents', 'Northgate Contracting'),
  r('insight_spending_mover_current:qb:vendor:207', '2026-10', 864800, 'cents', 'Northgate Contracting'),
  r('insight_spending_mover:qb:vendor:212', '2026-10', 41000, 'cents', 'Skyway Travel'),
  r('insight_spending_mover_rank:qb:vendor:212', '2026-10', 2, 'count', 'Skyway Travel'),
  r('insight_spending_mover_bp:qb:vendor:212', '2026-10', null, 'unavailable', 'Skyway Travel'),
  r('insight_spending_mover_previous:qb:vendor:212', '2026-09', 0, 'cents', 'Skyway Travel'),
  r('insight_spending_mover_current:qb:vendor:212', '2026-10', 41000, 'cents', 'Skyway Travel'),
];

const REVENUE: SavedResult[] = [
  r('insight_revenue_total', '2026-11', 1720000, 'cents'),
  r('insight_revenue_previous_total', '2026-10', 2080000, 'cents'),
  r('insight_revenue_change', '2026-11', -360000, 'cents'),
  r('insight_revenue_change_bp', '2026-11', -1731, 'bp'),
  r('insight_revenue_in_flight', '2026-11', 1, 'flag'),
  r('insight_revenue_mover:stripe:customer:cus_8', '2026-11', -200000, 'cents', 'Cobalt Security'),
  r('insight_revenue_mover_rank:stripe:customer:cus_8', '2026-11', 1, 'count', 'Cobalt Security'),
  r('insight_revenue_mover_bp:stripe:customer:cus_8', '2026-11', -10000, 'bp', 'Cobalt Security'),
  r('insight_revenue_mover_previous:stripe:customer:cus_8', '2026-10', 200000, 'cents', 'Cobalt Security'),
  r('insight_revenue_mover_current:stripe:customer:cus_8', '2026-11', 0, 'cents', 'Cobalt Security'),
];

describe('insightsFrom', () => {
  it('reads each area’s saved total, change, months and movers in their saved rank', () => {
    const [spending, revenue] = insightsFrom([...REVENUE, ...SPENDING]);
    expect(spending).toEqual({
      area: 'spending',
      period: '2026-10',
      previous_period: '2026-09',
      total: 9147209,
      previous_total: 9381709,
      change: -234500,
      change_bp: -250,
      in_flight: false,
      movers: [
        {
          name: 'Northgate Contracting',
          kind: 'vendor',
          current: 864800,
          previous: 767100,
          change: 97700,
          change_bp: 1274,
        },
        {
          name: 'Skyway Travel',
          kind: 'vendor',
          current: 41000,
          previous: 0,
          change: 41000,
          change_bp: null,
        },
      ],
    });
    expect(revenue).toMatchObject({
      area: 'revenue',
      period: '2026-11',
      previous_period: '2026-10',
      change: -360000,
      in_flight: true,
      movers: [{ name: 'Cobalt Security', kind: 'customer', change: -200000, previous: 200000, current: 0 }],
    });
  });

  it('a run without an area’s rows has no insight for it', () => {
    expect(insightsFrom(SPENDING).map((i) => i.area)).toEqual(['spending']);
    expect(insightsFrom([])).toEqual([]);
  });

  it('a half-saved insight (no total) is left out rather than shown with gaps', () => {
    expect(insightsFrom(SPENDING.filter((x) => x.metric !== 'insight_spending_total'))).toEqual([]);
  });
});

describe('aiCloudSpendFrom', () => {
  const ROWS: SavedResult[] = [
    r('ai_spend:qb:vendor:301', '2026-09', 42000, 'cents', 'Anthropic'),
    r('ai_spend:qb:vendor:301', '2026-10', 51000, 'cents', 'Anthropic'),
    r('cloud_spend:qb:vendor:56', '2026-10', 450000, 'cents', 'Amazon Web Services'),
    r('ai_cloud_spend_total', '2026-10', 501000, 'cents'),
    r('ai_cloud_spend_total', '2026-09', 42000, 'cents'),
  ];

  it('one line per vendor over every saved month, oldest first, AI before cloud', () => {
    expect(aiCloudSpendFrom(ROWS)).toEqual([
      { vendor: 'Anthropic', group: 'ai', months: ['2026-09', '2026-10'], amounts: [42000, 51000] },
      // No row for September: the engine saves a vendor's row only when it isn't zero (rules §17).
      { vendor: 'Amazon Web Services', group: 'cloud', months: ['2026-09', '2026-10'], amounts: [0, 450000] },
    ]);
  });

  it('a vendor paid only in an earlier month ends on zero, never on its old amount', () => {
    const rows = [
      r('ai_spend:qb:vendor:301', '2026-09', 42000, 'cents', 'Anthropic'),
      r('ai_cloud_spend_total', '2026-09', 42000, 'cents'),
      r('ai_cloud_spend_total', '2026-10', 0, 'cents'),
    ];
    expect(aiCloudSpendFrom(rows)[0]?.amounts).toEqual([42000, 0]);
  });

  it('no AI or cloud rows (the practice company): an empty list', () => {
    expect(aiCloudSpendFrom([r('ai_cloud_spend_total', '2026-10', 0, 'cents')])).toEqual([]);
  });
});
