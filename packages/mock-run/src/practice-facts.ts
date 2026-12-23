/**
 * The practice run's facts (S2.6, S8.8). Worked-out facts (tiles, insights, AI and cloud spend, hire
 * what-ifs) come from `practice-facts.generated.ts`, built from the answer key. The rest are written by
 * hand to match the practice company's planted events (`docs/data/practice-company.md`) and are clearly
 * mock: the trust-line counts, Action required, memories, the track record and the latest payments. S8.8,
 * S12 and S13 replace each with the engine's own.
 */
import type { ActionFact, LandedFact, MemoryFact, RunFacts, TrackRecordFact, TrustFact } from './contract';
import {
  GENERATED_AI_CLOUD_SPEND,
  GENERATED_INSIGHTS,
  GENERATED_RUNWAY_DANGER_CENTS,
  GENERATED_TILES,
  GENERATED_WHAT_IFS,
} from './practice-facts.generated';

const trust: TrustFact = {
  synced_at: '2026-11-20T06:10:00Z',
  rows_matched: 1284,
  checks_passed: 22,
  need_you: 4,
  fine: 1280,
};

/** Planted events: Cobalt and Ion cancel on 16 Nov; the Brightline look-alikes; two euro records; runway. */
const actions: ActionFact[] = [
  {
    id: 'churn-nov',
    priority: 'high',
    kind: 'problem',
    title: 'Two customers cancelled on 16 November 2026',
    amount: 360000,
    why: 'Cobalt Security and Ion Analytics paid for November 2026, then cancelled the same day. MRR is down from $20,800 to $17,200.',
    next_step: 'Ask each why they left, before the December 2026 invoices go out.',
    action: 'ask_nova',
    question: 'What does losing Cobalt Security and Ion Analytics do to our runway?',
  },
  {
    // The dates are the saved forecast's (ADR-0101); practice-run.test.ts fails when they drift apart.
    id: 'runway-worst',
    priority: 'medium',
    kind: 'problem',
    title: 'Your money never runs out on the base case, but on the worst case it runs out in May 2027',
    amount: null,
    why: 'If your trends keep going, you turn cash-flow positive by October 2027. But if revenue and costs keep moving like they did in their worst recent months, cash runs out seven months from now. Raising money or cutting costs takes months, so plan for that case now.',
    next_step: 'Look at what moves the date in the Decision Lab.',
    action: 'ask_nova',
    question: 'How long does our money last on the worst case?',
  },
  {
    id: 'duplicate-brightline',
    priority: 'medium',
    kind: 'problem',
    title: 'Two $6,000 checks to Brightline Media, 9 days apart',
    amount: 600000,
    why: 'Paid on 7 and 16 May 2026. It may be a duplicate; both stay in every total until you say otherwise.',
    next_step: 'Check with your accountant whether the second one was meant.',
    action: 'send_to_accountant',
  },
  {
    id: 'non-usd',
    priority: 'medium',
    kind: 'problem',
    title: 'Two records in euros are left out of the totals',
    amount: null,
    why: 'A €1,800 bill from Lisbon Design Studio and a €1,000 workshop invoice. V1 counts US dollars only.',
    next_step: 'Nothing to do unless they matter to you; they stay stored and flagged.',
    action: 'mark_reviewed',
  },
  {
    id: 'good-spending',
    priority: 'low',
    kind: 'good_news',
    title: 'Spending fell 2.5% in October 2026 (full month)',
    amount: 231564,
    why: 'Legal and design bills were smaller than in September 2026.',
    next_step: 'Nothing to do; Nova keeps watching.',
    action: 'mark_reviewed',
  },
];

const memories: MemoryFact[] = [
  {
    id: 'm-hire-mar',
    decided_on: '2026-03-02',
    decision: 'Hired two engineers in March 2026',
    reason: 'To ship the analytics product before the summer renewals.',
    prediction: 'Runway would drop by about two months; renewals would hold.',
    outcome: 'Runway dropped by 1.8 months. Every renewal held through October 2026.',
    origin: 'you_told_me',
  },
  {
    id: 'm-lumen-annual',
    decided_on: '2026-06-01',
    decision: 'Moved Lumen Education to an annual plan',
    reason: 'Cash up front, in exchange for a lower monthly price.',
    prediction: 'MRR down $600 a month; cash in June 2026 up by about $14,400.',
    outcome: 'As predicted.',
    origin: 'you_confirmed',
  },
  {
    id: 'm-harbor-late',
    decided_on: '2026-05-24',
    decision: 'Harbor Climate pays late, then pays',
    reason: 'Their card failed on 16 May 2026 and went through on 24 May 2026.',
    prediction: 'No change to MRR; watch their next payment.',
    outcome: null,
    origin: 'nova_found',
  },
];

const track_record: TrackRecordFact = {
  label: 'Runway calls within one month',
  hits: 7,
  calls: 9,
  items: [
    { as_of: '2026-02-28', called_month: '2027-08', actual_month: '2027-09', hit: true },
    { as_of: '2026-03-31', called_month: '2027-07', actual_month: '2027-09', hit: false },
    { as_of: '2026-04-30', called_month: '2027-09', actual_month: '2027-09', hit: true },
    { as_of: '2026-05-31', called_month: '2027-10', actual_month: '2027-10', hit: true },
    { as_of: '2026-06-30', called_month: '2027-10', actual_month: '2027-11', hit: true },
    { as_of: '2026-07-31', called_month: '2027-12', actual_month: '2027-11', hit: true },
    { as_of: '2026-08-31', called_month: '2028-01', actual_month: '2027-11', hit: false },
    { as_of: '2026-09-30', called_month: '2027-11', actual_month: '2027-11', hit: true },
    { as_of: '2026-10-31', called_month: '2027-11', actual_month: '2027-11', hit: true },
  ],
};

const landed: LandedFact[] = [
  { date: '2026-11-16', name: 'Forge Mobility', amount: 350000, direction: 'in', source: 'stripe' },
  { date: '2026-11-16', name: 'Juniper Bio', amount: 350000, direction: 'in', source: 'stripe' },
  { date: '2026-11-16', name: 'Cobalt Security', amount: 180000, direction: 'in', source: 'stripe' },
  {
    date: '2026-11-10',
    name: 'Northgate Contracting',
    amount: 864800,
    direction: 'out',
    source: 'quickbooks',
  },
  {
    date: '2026-11-05',
    name: 'Company card, October 2026',
    amount: 683152,
    direction: 'out',
    source: 'quickbooks',
  },
  {
    date: '2026-11-01',
    name: 'Harlan Street Properties',
    amount: 450000,
    direction: 'out',
    source: 'quickbooks',
  },
];

export const PRACTICE_FACTS: RunFacts = {
  is_mock: true,
  trust,
  tiles: GENERATED_TILES,
  insights: GENERATED_INSIGHTS,
  landed,
  ai_cloud_spend: GENERATED_AI_CLOUD_SPEND,
  actions,
  memories,
  track_record,
  what_ifs: GENERATED_WHAT_IFS,
  runway_danger_cents: GENERATED_RUNWAY_DANGER_CENTS,
  // The practice company's own record counts (fixtures/practice-company/canonical).
  reading: {
    invoices_read: 208,
    customers_found: 12,
    accounts_mapped: 33,
    ledger_lines: 933,
    months_loaded: 24,
    checks_passed: 22,
  },
};
