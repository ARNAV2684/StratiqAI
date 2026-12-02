// The practice company's saved what-if and decisions history, behind the same shape as S10's read API
// (`WhatIfReads`). Test-only: not exported from the package index. The what-if line itself is read from
// the pretend source's saved run (`pretendEngineSource({ whatIf: true })`), so it is the engine's own.
import type { EngineReadSource } from '@stratiq/db/engine-runs';
import type { SavedDecision, SavedWhatIf, WhatIfReads } from '../run/what-ifs';
import { ENGINE_COMPANY_ID } from './engine-source';

/** Version 1: nothing grows, no hires, the standard caps (`PRACTICE_WHAT_IF`). */
export const PRACTICE_VERSION: SavedWhatIf = {
  id: 'a0000000-0000-4000-8000-000000000001',
  version: 1,
  effectiveAt: '2026-11-18T16:20:00.000Z',
  reason: 'What if nothing grows at all',
  choices: {
    revenueGrowthPpm: 0,
    costGrowthPpm: 0,
    capFirstYearPpm: null,
    capSecondYearPpm: null,
    hires: [],
  },
};

/** The history, newest first: the saved what-if, then an earlier bank-account confirmation. */
export const PRACTICE_DECISIONS: SavedDecision[] = [
  {
    id: 'd0000000-0000-4000-8000-000000000002',
    occurredAt: '2026-11-18T16:20:00.000Z',
    kind: 'assumptions_saved',
    reason: 'What if nothing grows at all',
    changes: ['revenue_growth', 'cost_growth'],
    answer: null,
    assumptionSetId: PRACTICE_VERSION.id,
  },
  {
    id: 'd0000000-0000-4000-8000-000000000001',
    occurredAt: '2026-10-02T09:30:00.000Z',
    kind: 'bank_account_confirmed',
    reason: null,
    changes: null,
    answer: true,
    assumptionSetId: null,
  },
];

export function pretendWhatIfs(
  source: EngineReadSource,
  options: { none?: boolean } = {},
): WhatIfReads & { companiesAsked: Set<string> } {
  const companiesAsked = new Set<string>();
  const ours = (companyId: string) => companyId === ENGINE_COMPANY_ID && !options.none;
  return {
    companiesAsked,
    async assumptionVersions(companyId, page = {}) {
      companiesAsked.add(companyId);
      return ours(companyId) ? [PRACTICE_VERSION].slice(0, page.limit ?? 20) : [];
    },
    async decisionEvents(companyId, o = {}) {
      companiesAsked.add(companyId);
      if (!ours(companyId)) return { events: [] };
      const events = PRACTICE_DECISIONS.filter((e) => !o.kinds || o.kinds.includes(e.kind));
      return { events: events.slice(0, o.limit ?? 20) };
    },
    async customSeries(companyId, runId) {
      companiesAsked.add(companyId);
      const rows = await source.results(companyId, runId, { period: 'as-of', scenario: 'custom' });
      return { asOf: rows.map((r) => ({ metric: r.metric, value: r.value, unit: r.unit })) };
    },
  };
}
