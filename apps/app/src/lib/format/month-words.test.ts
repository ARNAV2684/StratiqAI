import { describe, expect, it } from 'vitest';
import { practiceRun } from '@stratiq/mock-run';
import {
  baseSpan,
  cancelledSentence,
  cashFlowPositiveMonth,
  forMonth,
  lastsWholeForecast,
  lastsWords,
  outMonthWords,
  runwayGreeting,
} from './month-words';
import { withSaved } from './testing/with-saved';

describe('months in sentences (polish item 7)', () => {
  it('a closed month says "(full month)"; the month under way says "so far"', () => {
    expect(forMonth('2026-10', false)).toBe('in October 2026 (full month)');
    expect(forMonth('2026-11', true)).toBe('so far in November 2026');
  });

  it('names the practice company’s two cancellations with the month and year', () => {
    expect(cancelledSentence(practiceRun)).toBe('Two customers cancelled in November 2026');
  });
});

const lasting = withSaved({
  'projected_runway_status:runs_out|base': null,
  'projected_runway_status:more_than_24_months|base': 1,
  'projected_runway_month|base': null,
  'projected_runway_months_from_now|base': null,
});
const positive = withSaved({
  'projected_runway_status:runs_out|base': null,
  'projected_runway_status:cash_flow_positive|base': 1,
  'projected_runway_month|base': null,
  'projected_runway_months_from_now|base': null,
  'cash_flow_positive_month|base': 202708,
});

describe('the runway in words (the review of 23 Dec 2026, items 02 and 03)', () => {
  it('says how many months, on what assumption, and the month beside it', () => {
    // answer key: Base runs out in 2027-10, 12 months from now; Worst in 2027-05, 7 months from now.
    expect(lastsWords(practiceRun, 'base')).toBe(
      'lasts 12 months if past growth continues (until October 2027)',
    );
    expect(lastsWords(practiceRun, 'worst')).toBe('lasts 7 months (until May 2027)');
    expect(outMonthWords(practiceRun, 'worst')).toBe('May 2027');
    expect(lastsWholeForecast(practiceRun, 'worst')).toBe(false);
  });

  it('says 24+ months, with the cash-flow-positive month beside it, when a case turns positive', () => {
    expect(cashFlowPositiveMonth(practiceRun, 'base')).toBeNull();
    expect(cashFlowPositiveMonth(practiceRun, 'best')).toBe(202709);
    expect(lastsWords(practiceRun, 'best')).toBe('lasts 24+ months (cash-flow positive by September 2027)');
    expect(outMonthWords(practiceRun, 'best')).toBe('24+ months');
    expect(lastsWords(positive, 'base')).toBe(
      'lasts 24+ months if past growth continues (cash-flow positive by August 2027)',
    );
  });

  it('says 24+ months when the case lasts the whole forecast', () => {
    expect(lastsWords(lasting, 'base')).toBe('lasts 24+ months if past growth continues');
    expect(outMonthWords(lasting, 'base')).toBe('24+ months');
  });

  it('says so when the cash has run out already', () => {
    const out = withSaved({
      'projected_runway_status:runs_out|base': null,
      'projected_runway_status:out_of_cash_now|base': 1,
      'projected_runway_month|base': null,
      'projected_runway_months_from_now|base': null,
    });
    expect(lastsWords(out, 'base')).toBe('has run out already');
  });
});

describe('what Base assumes', () => {
  it('names the last 12 months, a shorter history, or the whole history on an older run (ADR-0111)', () => {
    expect(baseSpan(practiceRun)).toBe('from the last 12 months');
    expect(baseSpan(withSaved({ growth_base_changes: 7, history_months: 8 }))).toBe(
      'over your 8 months of history',
    );
    expect(baseSpan(withSaved({ growth_base_changes: null }))).toBe('over your whole history');
  });
});

describe('Nova’s greeting', () => {
  it('gives today’s runway first, then what past growth would do', () => {
    expect(runwayGreeting(practiceRun)).toBe(
      'At today’s burn, cash lasts 9.79 months. If past growth continues, it lasts 12 months.',
    );
    expect(runwayGreeting(lasting)).toBe(
      'At today’s burn, cash lasts 9.79 months. If past growth continues, it lasts 24+ months.',
    );
  });

  it('gives no month figure for today when the company isn’t burning cash', () => {
    const notBurning = withSaved(
      { current_runway_months: null, current_runway_average_net_cash_burn: -50_000 },
      positive,
    );
    expect(runwayGreeting(notBurning)).toBe(
      'You’re not burning cash right now. If past growth continues, cash lasts 24+ months.',
    );
  });

  it('leaves the forecast out when there is none yet, and is empty when nothing is saved', () => {
    const none = {
      'projected_runway_status:runs_out|base': null,
      'projected_runway_month|base': null,
      'projected_runway_months_from_now|base': null,
    };
    expect(runwayGreeting(withSaved(none))).toBe('At today’s burn, cash lasts 9.79 months.');
    expect(
      runwayGreeting(
        withSaved({
          ...none,
          current_runway_months: null,
          current_runway_average_net_cash_burn: null,
        }),
      ),
    ).toBe('');
  });
});
