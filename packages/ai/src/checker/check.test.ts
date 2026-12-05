// S11.3 · The number checker, tested directly (stabilization ST5: it had no tests of its own).
// Facts are the practice company's (docs/data/answer-key.csv).
import { describe, expect, it } from 'vitest';
import type { Fact, FactPack, NumberFact } from '../facts/types';
import { checkAnswer, familiesIn, familyOf } from './check';
import { extractNumbers } from './extract';

const RUN = 'run_0042';
const asOf = { kind: 'as_of', date: '2026-11-19' } as const;
const forecast = { kind: 'forecast', months: 24 } as const;

function fact(
  metric: string,
  unit: NumberFact['unit'],
  value: number,
  scenario: Fact['scenario'] = 'actual',
): NumberFact {
  const period = scenario === 'actual' ? asOf : forecast;
  return {
    id: `${RUN}:${metric}:${scenario}:${scenario === 'actual' ? 'asof-2026-11-19' : 'forecast-24m'}`,
    metric,
    label: metric,
    period,
    scenario,
    source: { runId: RUN, from: metric },
    unit,
    value,
  };
}

const FACTS: Fact[] = [
  fact('current_runway_months', 'months_x100', 979),
  fact('available_cash', 'cents', 73_646_149),
  fact('current_runway_average_net_cash_burn', 'cents', 7_521_571),
  fact('active_customers', 'count', 10),
  fact('mrr_churn_rate', 'bp', 1731),
  fact('projected_runway_months_from_now', 'count', 13, 'base'),
  fact('projected_runway_month', 'yyyymm', 202711, 'base'),
  fact('growth_revenue_raw', 'ppm', 184_017, 'best'),
  fact('history_months', 'count', 24),
];

const pack: FactPack = {
  tool: 'get_metric',
  companyScope: 'bound',
  stamp: {
    runId: RUN,
    rulesVersion: '2026.11.20-1',
    dataAsOf: '2026-11-19',
    lastSyncedAt: '2026-11-19T02:12:00Z',
    runKind: 'standard',
  },
  facts: FACTS,
  rules: [],
  unavailable: [],
  missing: [],
};

const check = (text: string, founderMessages: string[] = []) =>
  checkAnswer({ text, packs: [pack], founderMessages });
const passes = (text: string) => expect(check(text).ok, text).toBe(true);
const fails = (text: string) => expect(check(text).ok, text).toBe(false);

describe('runway is never rounded up, and never borrowed from another number', () => {
  it('accepts runway as saved, or cut down to fewer decimals', () => {
    passes('Your current runway is 9.79 months.');
    passes('Your current runway is 9.7 months.');
    passes('Your current runway is 9 months.');
  });

  it('refuses runway rounded up', () => {
    fails('Your current runway is 9.8 months.');
    fails('Your current runway is 10 months.');
  });

  it('refuses a duration that only matches an unrelated count (the audit bug: 10 customers ≠ 10 months)', () => {
    fails('Runway is 10 months.');
  });

  it('accepts a count of months for a month-count fact, and refuses one for a customer count', () => {
    passes('On the Base forecast, cash lasts 13 months.');
    passes('This uses 24 months of history.');
    fails('You have had customers for 10 months.');
  });
});

describe('a number must be about what the sentence talks about, and precise enough', () => {
  it('refuses a burn figure that is really the cash balance, rounded beyond recognition', () => {
    fails('Your burn is $1 million.');
    fails('Your burn is about $1M.');
    fails('Cash in the bank is about $1M.');
    fails('Cash in the bank is $0.7M.'); // one significant figure of $736K is too rough
  });

  it('accepts sensible rounding of the right fact', () => {
    passes('Cash in the bank is $736,461.49.');
    passes('Cash in the bank is about $736K.');
    passes('Cash in the bank is $0.74M.');
    passes('Your average monthly burn is about $75K.');
  });

  it('accepts a sentence that names no metric, matched to any fact', () => {
    passes('That is $736K.');
  });

  it('sorts metrics into families and reads families from a sentence', () => {
    expect(familyOf('current_runway_months')).toBe('runway');
    expect(familyOf('current_runway_average_net_cash_burn')).toBe('burn');
    expect(familyOf('gross_burn.driver.1.delta')).toBe('burn');
    expect(familyOf('available_cash')).toBe('cash');
    expect(familyOf('growth_revenue_raw')).toBe('growth');
    expect(familyOf('row.qb:line:1.amount')).toBeNull();
    expect([...familiesIn('Runway is 10 months.')]).toEqual(['runway']);
    expect([...familiesIn('That is $736K.')]).toEqual([]);
  });
});

describe('the engine units', () => {
  it('reads shares in basis points and rates in parts per million as percentages', () => {
    passes('MRR churn this month is 17.3%.');
    passes('Best assumes revenue growth of 18.4% a month.');
    passes('Best assumes revenue growth of 18% a month.');
    fails('Best assumes revenue growth of 20% a month.');
  });

  // Polish item 13 (4 Dec 2026): real Claude wrote "Costs fall 1.3% a month" and it was turned down.
  it('a revenue or cost growth rate may sit in a sentence about revenue or costs', () => {
    const rates = (text: string) =>
      checkAnswer({
        text,
        founderMessages: [],
        packs: [
          {
            ...pack,
            facts: [
              fact('growth_revenue_raw', 'ppm', 5_236, 'base'),
              fact('growth_cost_raw', 'ppm', -13_306, 'base'),
            ],
          },
        ],
      }).ok;
    expect(rates('On the Base forecast, costs fall 1.3% a month.')).toBe(true);
    expect(rates('Revenue rises 0.5% a month on the Base forecast.')).toBe(true);
    // Each rate still only fits its own subject, and still has to be the saved number.
    expect(rates('Revenue falls 1.3% a month on the Base forecast.')).toBe(false);
    expect(rates('On the Base forecast, costs fall 2.1% a month.')).toBe(false);
    expect(rates('Cash in the bank falls 1.3% a month.')).toBe(false);
  });

  it('reads a yyyymm month as a date', () => {
    passes('On the Base forecast, cash runs out in November 2027.');
    fails('On the Base forecast, cash runs out in October 2027.');
  });

  it('accepts a number the founder typed, and the run stamp dates', () => {
    expect(check('You asked about $50,000.', ['What if we spend $50,000 more?']).ok).toBe(true);
    passes('These numbers cover up to November 19, 2026.');
  });
});

// Fix (5 Dec 2026) · "as of December 4, 2026" was credited to the first saved figure with that date, so a
// follow-up's card showed a tile for a figure from an earlier answer that its words never said.
describe('a date cites a figure only when the date is the figure', () => {
  const cited = (text: string) => {
    const r = check(text);
    expect(r.ok, text).toBe(true);
    return r.ok ? r.citedFactIds : [];
  };

  it('a date that only says when a figure applies is approved, but cites nothing', () => {
    expect(cited('These numbers cover up to November 19, 2026.')).toEqual([]);
    expect(cited('As of November 19, 2026, here is where things stand.')).toEqual([]);
  });

  it('a date that matches no saved figure, the run stamp or the founder is still blocked', () => {
    fails('These numbers cover up to November 18, 2026.');
    fails('As of December 4, 2026, here is where things stand.');
    fails('In March 2026, here is where things stood.');
  });

  it('the figures said beside it are still cited, and only those', () => {
    expect(cited('Your current runway is 9.79 months as of November 19, 2026.')).toEqual([
      `${RUN}:current_runway_months:actual:asof-2026-11-19`,
    ]);
  });

  it('the cash-out month is the figure itself, so it is still cited', () => {
    expect(cited('On the Base forecast, cash runs out in November 2027.')).toEqual([
      `${RUN}:projected_runway_month:base:forecast-24m`,
    ]);
  });
});

describe('extractNumbers', () => {
  it('gives money in cents, percentages in basis points and durations in months, with their precision', () => {
    const [money] = extractNumbers('$17.2K');
    expect(money).toMatchObject({ kind: 'money', value: 1_720_000, step: 10_000 });
    const [pct] = extractNumbers('18.4%');
    expect(pct).toMatchObject({ kind: 'percent', value: 1840, step: 10 });
    const [dur] = extractNumbers('9.79 months');
    expect(dur).toMatchObject({ kind: 'duration', value: 9.79, step: 0.01 });
  });
});

// Named facts (5 Dec 2026) · "money in", "money came in", "paid in" and "paid us" are revenue words, so a
// customer's money in (`cash_revenue_by_customer:…`, family revenue) is checked as revenue. The figures are
// the made-up Bayview company's (packages/ai/src/testing/bayview.ts): $50,400 in, $358,680 in the bank.
describe('"money in" and "paid us" are revenue words', () => {
  const customerIn = fact('cash_revenue_by_customer:qb:customer:42', 'cents', 5_040_000);
  const bankSameAmount = fact('cash_month_end_by_account:qb:account:9001', 'cents', 5_040_000);
  const with_ = (facts: Fact[]) => (text: string) =>
    checkAnswer({ text, packs: [{ ...pack, facts }], founderMessages: [] }).ok;

  it('reads revenue from the new words, and nothing else changes for other sentences', () => {
    expect([...familiesIn('Bayview Members paid us $50,400.')]).toEqual(['revenue']);
    expect([...familiesIn('Money in from this customer was $50,400.')]).toEqual(['revenue', 'customers']);
    expect([...familiesIn('The money came in on the 10th.')]).toEqual(['revenue']);
    // Paying out is not money in.
    expect([...familiesIn('We paid out $50,400.')]).toEqual([]);
    expect([...familiesIn('We paid off the card.')]).toEqual([]);
    expect([...familiesIn('Cash in the bank is $358,680.')]).toEqual(['cash']);
  });

  it('passes a money-in figure that matches a saved revenue fact', () => {
    const check = with_([customerIn]);
    expect(check('Bayview Members paid us $50,400 in November.')).toBe(true);
    expect(check('Money in from this customer was $50,400.')).toBe(true);
  });

  it('blocks a money-in figure with no matching revenue fact, even when another family holds the amount', () => {
    const check = with_([bankSameAmount]);
    // Before the new words this sentence named no family, so the bank balance of the same amount matched it.
    expect(check('Bayview Members paid us $50,400 in November.')).toBe(false);
    expect(check('Money in from this customer was $50,400.')).toBe(false);
    expect(with_([customerIn])('Bayview Members paid us $97,950 in November.')).toBe(false);
  });

  it('the one thing it allows that was blocked before: a revenue fact in a sentence that also names customers', () => {
    // "customer" alone made this a customers-only sentence, so a revenue fact was refused; saying the money
    // came in now lets that revenue fact (and only a revenue fact, matched to the cent) through.
    expect([...familiesIn('This customer brought $50,400.')]).toEqual(['customers']);
    expect(with_([customerIn])('This customer brought $50,400.')).toBe(false);
    expect(with_([customerIn])('Money in from this customer was $50,400.')).toBe(true);
  });
});
