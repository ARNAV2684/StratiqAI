#!/usr/bin/env node
// S2.2.6 / S2.6: works out the practice run's facts from the answer key, standing in for the engine's S8.8
// facts until S8 is built. Screens only show these; they never calculate (rule 6). This script is the one
// place a change, a share or a hire what-if is worked out for the mock, and each rule here is the rule S8.8
// must follow:
//   - a tile's change is this period minus the previous one; its share is the change over the previous value;
//   - an insight's movers are the four largest changes (by size) between the last two complete months;
//   - a hire what-if (L19) adds people × cost each to forecast spending from the start month on, as a fixed
//     amount the growth rates and caps don't scale, on top of the base case's ending cash.
// Shares are rounded half away from zero to whole basis points (rules.md §1.2).
// Usage: pnpm mock-run:build (runs both builders)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAnswerKey } from './build-practice-run.mjs';

const roundHalfAway = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));
const shareBp = (change, base) => (base ? roundHalfAway((change * 10000) / Math.abs(base)) : null);

export function buildFacts(rows) {
  const get = (metric, period, scenario = '') =>
    rows.find((r) => r[0] === metric && r[1] === period && r[2] === scenario)?.[3] ?? null;
  const series = (metric, scenario = '') =>
    rows
      .filter((r) => r[0] === metric && r[2] === scenario && r[1] !== 'as-of')
      .sort((a, b) => a[1].localeCompare(b[1]));
  // Keyed rows are filed by ID; the name a screen shows is the row's label.
  const labelOf = new Map(rows.map((r) => [r[0], r[5]]));
  const lastComplete = '2026-10';
  const prevComplete = '2026-09';

  const tile = ({
    metric,
    label,
    plain,
    period,
    previous,
    unit = 'cents',
    up_is_good,
    source,
    state = 'final',
    state_reason,
    math,
  }) => {
    const value = get(metric, period);
    const prev = previous ? get(metric, previous) : null;
    const change = value !== null && prev !== null ? value - prev : null;
    const s = series(metric)
      .filter((r) => r[1] <= period)
      .slice(-12)
      .map((r) => r[3] ?? 0);
    return {
      metric,
      label,
      plain,
      period,
      value,
      unit,
      previous_period: previous ?? null,
      previous_value: prev,
      change,
      change_bp: change !== null && prev !== null ? shareBp(change, prev) : null,
      up_is_good,
      source,
      state,
      ...(state_reason ? { state_reason } : {}),
      series: s,
      math,
    };
  };

  const tiles = {
    cash: tile({
      metric: 'cash_month_end',
      label: 'Cash today',
      plain: 'Cash in the bank at the end of October',
      period: lastComplete,
      previous: prevComplete,
      up_is_good: true,
      source: { source: 'quickbooks', rows: 214 },
      math: [
        'Cash at month end = the balance of both bank accounts on 31 Oct 2026',
        'Read from the QuickBooks ledger',
      ],
    }),
    net_cash_burn: tile({
      metric: 'net_cash_burn',
      label: 'Net Cash Burn',
      plain: 'Money out minus money in, in October',
      period: lastComplete,
      previous: prevComplete,
      up_is_good: false,
      source: { source: 'quickbooks', rows: 96 },
      math: ['Net Cash Burn = Cash Burn − Cash Revenue', 'Financing in (loans, equity) is left out'],
    }),
    mrr: tile({
      metric: 'mrr',
      label: 'MRR',
      plain: 'Monthly recurring revenue, so far this month',
      period: '2026-11',
      previous: lastComplete,
      up_is_good: true,
      source: { source: 'stripe', rows: 12 },
      state: 'open_month',
      state_reason: "November isn't closed yet, so this figure may change.",
      math: [
        'MRR = subscription invoice lines net of discounts, recurring only; annual plans ÷ 12',
        'From Stripe, as of 19 Nov 2026',
      ],
    }),
    gross_burn: tile({
      metric: 'gross_burn',
      label: 'Gross Burn',
      plain: 'Everything the company spent on running itself in October',
      period: lastComplete,
      previous: prevComplete,
      up_is_good: false,
      source: { source: 'quickbooks', rows: 88 },
      math: ['Gross Burn = cost of goods sold + operating expenses', 'Equipment and deposits are left out'],
    }),
    cash_revenue: tile({
      metric: 'cash_revenue',
      label: 'Cash Revenue',
      plain: 'Money that came in from customers and interest in October',
      period: lastComplete,
      previous: prevComplete,
      up_is_good: true,
      source: { source: 'both', rows: 15 },
      math: [
        'Cash Revenue = money in from customers, interest and refunds from vendors',
        'Loans and investment are left out',
      ],
    }),
  };
  // Current runway is an as-of figure: no previous period in the run yet.
  const cr = get('current_runway_months', 'as-of');
  tiles.current_runway = {
    metric: 'current_runway_months',
    label: 'Current runway',
    plain: 'Cash today divided by the average Net Cash Burn of the last 6 months',
    period: 'as-of',
    value: cr,
    unit: 'months_x100',
    previous_period: null,
    previous_value: null,
    change: null,
    change_bp: null,
    up_is_good: true,
    source: { source: 'quickbooks', rows: 214 },
    state: 'final',
    series: [],
    math: [
      'Current runway = available cash ÷ the 6-month average Net Cash Burn',
      'Projected runway (the headline) uses the 24-month forecast instead',
    ],
  };

  const movers = (family, kind, period, previous) => {
    const keys = new Set(
      rows
        .filter((r) => r[0].startsWith(`${family}:`) && (r[1] === period || r[1] === previous))
        .map((r) => r[0].slice(family.length + 1)),
    );
    return [...keys]
      .filter((key) => key !== 'none') // "no vendor"
      .map((key) => {
        const current = get(`${family}:${key}`, period) ?? 0;
        const prev = get(`${family}:${key}`, previous) ?? 0;
        return {
          name: labelOf.get(`${family}:${key}`),
          kind,
          current,
          previous: prev,
          change: current - prev,
          change_bp: shareBp(current - prev, prev),
        };
      })
      .filter((m) => m.change !== 0)
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.name.localeCompare(b.name))
      .slice(0, 4);
  };
  const insight = (area, metric, family, kind, period, previous, in_flight) => {
    const total = get(metric, period) ?? 0;
    const prev = get(metric, previous) ?? 0;
    return {
      area,
      period,
      previous_period: previous,
      total,
      previous_total: prev,
      change: total - prev,
      change_bp: shareBp(total - prev, prev),
      movers: movers(family, kind, period, previous),
      in_flight,
    };
  };
  const insights = [
    insight('spending', 'expenses', 'expense_by_vendor', 'vendor', lastComplete, prevComplete, false),
    insight('revenue', 'mrr', 'mrr_by_customer', 'customer', '2026-11', lastComplete, true),
  ];

  const CLOUD = /hosting|cloud|aws|azure|google cloud/i;
  const AI = /openai|anthropic|cohere|mistral|hugging ?face/i;
  const vendors = new Map(rows.filter((r) => r[0].startsWith('expense_by_vendor:')).map((r) => [r[0], r[5]]));
  const ai_cloud_spend = [...vendors]
    .filter(([, v]) => CLOUD.test(v) || AI.test(v))
    .map(([metric, vendor]) => {
      const s = series(metric).slice(-12);
      return {
        vendor,
        group: AI.test(vendor) ? 'ai' : 'cloud',
        months: s.map((r) => r[1]),
        amounts: s.map((r) => r[3] ?? 0),
      };
    });

  // Hire what-ifs (L19), on top of the base case.
  const base = series('forecast_ending_cash', 'base');
  const what_ifs = [];
  for (const people of [1, 2, 3])
    for (const cost of [1000000, 1500000])
      for (const start of ['2027-01', '2027-03']) {
        let added = 0;
        const ending = base.map((r) => {
          if (r[1] >= start) added += people * cost;
          return (r[3] ?? 0) - added;
        });
        const out = ending.findIndex((v) => v < 0);
        const savedBaseN = get('projected_runway_months_from_now', 'as-of', 'base');
        const baseN = savedBaseN ?? 24;
        const n = out === -1 ? null : out + 1;
        const change = n === null ? null : n - baseN;
        const label = `Hire ${people}`;
        what_ifs.push({
          base_months_from_now: baseN,
          change_months: change,
          waterfall: [
            // Base never runs out (ADR-0101) or lasts the forecast: it sits at 24 and reads "24+", as the app does.
            {
              label: 'Today',
              from: 0,
              to: baseN * 100,
              kind: 'total',
              text: savedBaseN === null ? '24+' : String(baseN),
            },
            {
              label,
              from: baseN * 100,
              to: (n ?? 24) * 100,
              kind: (change ?? 0) >= 0 ? 'up' : 'down',
              text: change === null ? '0' : `${change > 0 ? '+' : '−'}${Math.abs(change)}`,
            },
            {
              label: 'Result',
              from: 0,
              to: (n ?? 24) * 100,
              kind: 'total',
              text: n === null ? '24+' : String(n),
            },
          ],
          people,
          cost_each: cost,
          start_month: start,
          runway_month: out === -1 ? null : base[out][1],
          // Counted like the engine's projected_runway_months_from_now: the first forecast month is month 1.
          months_from_now: out === -1 ? null : out + 1,
          ending_cash: ending,
        });
      }

  // The engine's saved line (S10 E0, `runway_danger_cash`): 3 × the 6-month average Net Cash Burn, saved as
  // unavailable when the company isn't burning cash. Read, never worked out here; null when it isn't a cost.
  const danger = get('runway_danger_cash', 'as-of');
  const runway_danger_cents = danger !== null && danger !== undefined && danger > 0 ? danger : null;

  return { tiles, insights, ai_cloud_spend, what_ifs, runway_danger_cents };
}

export function render(rows) {
  const facts = buildFacts(rows);
  return `// Generated by scripts/mock-run/build-practice-facts.mjs from docs/data/answer-key.csv. Do not edit.
// The practice run's worked-out facts, standing in for the engine's S8.8 facts.
import type { HireWhatIf, InsightFact, TileFact, VendorSpendFact } from './contract';

export const GENERATED_TILES: Record<string, TileFact> = ${JSON.stringify(facts.tiles, null, 2)};

export const GENERATED_INSIGHTS: InsightFact[] = ${JSON.stringify(facts.insights, null, 2)};

export const GENERATED_AI_CLOUD_SPEND: VendorSpendFact[] = ${JSON.stringify(facts.ai_cloud_spend, null, 2)};

export const GENERATED_WHAT_IFS: HireWhatIf[] = ${JSON.stringify(facts.what_ifs)};

export const GENERATED_RUNWAY_DANGER_CENTS = ${facts.runway_danger_cents};
`;
}

if (process.argv[1]?.endsWith('build-practice-facts.mjs')) {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const rows = parseAnswerKey(readFileSync(join(repo, 'docs', 'data', 'answer-key.csv'), 'utf8'));
  writeFileSync(join(repo, 'packages', 'mock-run', 'src', 'practice-facts.generated.ts'), render(rows));
  console.log('Mock run facts written to packages/mock-run/src/practice-facts.generated.ts');
}
