/**
 * S11.4.3 · "Ask about this" asks about its own number. Arnav's seam, 2 Dec 2026: "Each question answers its own
 * number": on the free stand-in, every card's question and every question the rows drawer offers gets an answer
 * whose first figure is that exact saved number. The drawer offers one only where Nova answers that number
 * ("Show it only where Nova answers that number"). No paid model is called.
 */
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it } from 'vitest';
import { homeCards } from '@/lib/home/cards';
import { burnCards } from '@/lib/rooms/burns';
import { DEFAULT_VIEW } from '@/lib/shell/date-range';
import { drawerQuestion } from './ask-about';
import type { NovaPrefill } from './prefill';
import { answersOnTheTour } from './testing/tour-answers';

const RUN_ID = practiceRun.meta.run_id;
const keyOf = (a: NovaPrefill['about']) => `run:${a.metric}|${a.period}|${a.scenario}`;

/** Each question's answer, and the number its first figure is. */
async function firstFigures(asks: NovaPrefill[]) {
  const answers = await answersOnTheTour(asks.map((a) => a.question));
  return answers.map(([question, a], i) => ({
    question,
    kind: a.kind,
    first: a.tiles[0]?.rowsRef ?? null,
    wanted: keyOf(asks[i]!.about),
  }));
}

describe('"Ask about this" answers its own number (S11.4.3)', () => {
  it('every card on the Command Center and the Cash Forecast', async () => {
    const asks = [...homeCards(practiceRun, DEFAULT_VIEW), ...burnCards(practiceRun, DEFAULT_VIEW)].map(
      (c) => c.ask,
    );
    expect(asks.map((a) => a.question)).toContain('What’s behind our cash in the bank today?');
    for (const r of await firstFigures(asks)) {
      expect(r.kind, r.question).toBe('answer');
      expect(r.first, r.question).toBe(r.wanted);
    }
  });

  // The numbers Nova answers directly, first figure first, in every period and case the practice run saves a
  // value for: cash, projected runway, the four burns, MRR, ARR, net income and the lowest balance. (Arnav was
  // also told "MRR moves": the stand-in puts total MRR first for those, so the drawer leaves them out.)
  const ANSWERED = [
    'available_cash',
    'projected_runway_months_from_now',
    'gross_burn',
    'cash_burn',
    'operating_net_burn',
    'net_cash_burn',
    'mrr',
    'arr',
    'net_income',
    'lowest_projected_balance',
  ];

  it('the rows drawer offers a question for each of those numbers, and each is answered about it', async () => {
    const keys = practiceRun.results.filter((r) => ANSWERED.includes(r.metric) && r.value !== null);
    expect(new Set(keys.map((k) => k.metric))).toEqual(new Set(ANSWERED));
    const asks = keys.map((k) => drawerQuestion(k, RUN_ID));
    asks.forEach((a, i) => expect(a, `${keys[i]!.metric} ${keys[i]!.period}`).not.toBeNull());
    const wrong = (await firstFigures(asks as NovaPrefill[]))
      .filter((r) => r.kind !== 'answer' || r.first !== r.wanted)
      .map((r) => `${r.question} → ${r.kind} ${r.first ?? ''}`);
    expect(wrong).toEqual([]);
  }, 60_000);

  it('offers none where Nova would answer a different number, or none', () => {
    for (const metric of [
      'income',
      'expenses',
      'cogs',
      'expense_by_vendor:qb:vendor:202',
      'mrr_by_customer:stripe:customer:cus_PC000000000001',
      'mrr_by_plan:stripe:product:prod_PCGrowth00001',
      'new_mrr',
      'churned_mrr',
      'projected_runway_month',
      'forecast_ending_cash',
      'forecast_cash_burn',
    ])
      expect(
        drawerQuestion({ metric, period: '2026-10', scenario: '', value: 1 }, RUN_ID),
        metric,
      ).toBeNull();
    // A case with no saved value (cash never runs out on Best) has nothing to ask about.
    expect(
      drawerQuestion(
        { metric: 'projected_runway_months_from_now', period: 'as-of', scenario: 'best', value: null },
        RUN_ID,
      ),
    ).toBeNull();
  });

  it('carries the number it is about, and the run', () => {
    expect(
      drawerQuestion({ metric: 'net_cash_burn', period: '2026-10', scenario: '', value: 7277574 }, RUN_ID),
    ).toEqual({
      question: 'What’s behind our Net Cash Burn for October 2026?',
      about: { run_id: RUN_ID, metric: 'net_cash_burn', period: '2026-10', scenario: '' },
    });
  });
});
