// The redesign, step 8 · What the Visual Lab and its two cards show: the saved run's own numbers, in honest words.
import { describe, expect, it } from 'vitest';
import { computeForecast } from '@stratiq/engine';
import {
  findResult,
  practiceRun,
  seriesOf,
  type ResultRow,
  type SavedRun,
  type Scenario,
} from '@stratiq/mock-run';
import {
  breakEvenWords,
  clockView,
  forecastInput,
  futuresView,
  layersView,
  leftToday,
  mapView,
  multipleView,
  multipleWords,
  partOfDay,
  payingNow,
  raceView,
  raiseView,
} from './visuals';

const row = (
  metric: string,
  period: string,
  value: number | null,
  scenario: Scenario = '',
  label = '',
): ResultRow => ({ metric, period, scenario, value, unit: 'cents', sources: [], label });

/** A copy of the practice run with some rows replaced, added, or (value null) taken away. */
function changed(rows: ResultRow[], run: SavedRun = practiceRun): SavedRun {
  const key = (r: ResultRow) => `${r.metric}|${r.period}|${r.scenario}`;
  const keys = new Set(rows.map(key));
  return {
    ...run,
    results: [...run.results.filter((r) => !keys.has(key(r))), ...rows.filter((r) => r.value !== null)],
  };
}

const without = (metric: string): SavedRun => ({
  ...practiceRun,
  results: practiceRun.results.filter((r) => r.metric !== metric),
});

/** Made up: eight months of 2030, two customers, one of whom leaves; $1,000 in and $2,000 out every month. */
const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08'].map((m) => `2030-${m}`);
const small: SavedRun = {
  ...practiceRun,
  company: { ...practiceRun.company, data_as_of: '2030-08-31' },
  results: MONTHS.flatMap((m, i) => [
    row('gross_burn', m, 200_000),
    row('net_cash_burn', m, 100_000),
    row('mrr', m, i < 4 ? 30_000 : 10_000 + i * 10_000),
    row('active_customers', m, i < 4 ? 2 : 1),
    row('mrr_by_customer:1', m, i < 4 ? 20_000 : 10_000 + i * 10_000, '', 'Acorn'),
    ...(i < 4 ? [row('mrr_by_customer:2', m, 10_000, '', 'Birch')] : []),
    row('expense_by_vendor:9', m, 150_000, '', 'Cedar Payroll'),
    row('expense_by_vendor:none', m, 50_000, '', 'No vendor'),
  ]),
};

describe('the charts stand on the run’s own forecast', () => {
  it('rebuild exactly the saved lines from the saved months', () => {
    const forecast = computeForecast(forecastInput(practiceRun)!);
    for (const c of ['base', 'best', 'worst'] as const)
      expect(forecast.scenarios![c].months.map((m) => m.endingCash)).toEqual(
        seriesOf(practiceRun, 'forecast_ending_cash', c).map((r) => r.value),
      );
  });

  it('are not drawn from part of the history', () => {
    const month = seriesOf(practiceRun, 'cash_burn')[3]!.period;
    const missing = changed([row('cash_burn', month, null)]);
    expect(forecastInput(missing)).toBeNull();
    expect([futuresView(missing), mapView(missing)]).toEqual([null, null]);
  });

  it('wait for a forecast', () => {
    const none = without('forecast_ending_cash');
    expect([futuresView(none), mapView(none), raceView(none), raiseView(none, 'base')]).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('a thousand futures', () => {
  it('say how many run out, how many last, and the month that comes up most', () => {
    const { futures, say } = futuresView(practiceRun)!;
    expect(say).toContain(`*${futures.runOut} of 1,000* replays the money runs out`);
    expect(say).toContain(`In the other *${futures.last}* it lasts all 24 months.`);
    expect(say).not.toMatch(/never/i);
  });
});

describe('the runway map', () => {
  it('agrees with the saved base case on where you are', () => {
    const { map, say } = mapView(practiceRun)!;
    expect(map.you).toEqual({
      revenue: findResult(practiceRun, 'growth_revenue_raw', 'as-of', 'base')!.value,
      cost: findResult(practiceRun, 'growth_cost_raw', 'as-of', 'base')!.value,
    });
    expect(say).toContain('all 24 months');
  });

  it('says the months left when the money runs out', () => {
    const out = changed([
      row('projected_runway_month', 'as-of', 202707, 'base'),
      row('projected_runway_months_from_now', 'as-of', 9, 'base'),
    ]);
    expect(mapView(out)!.say).toMatch(/^You sit at \*9 months\*\. Keep spending growth where it is/);
  });
});

describe('the race to break-even', () => {
  it('says when money in pays for everything', () => {
    const run = changed([
      row('cash_flow_positive_month', 'as-of', 202708, 'base'),
      row('projected_runway_month', 'as-of', null, 'base'),
    ]);
    const race = raceView(run)!;
    expect(race.months).toHaveLength(race.past.length + 24);
    expect(race.out.base).toBeNull();
    expect(race.say).toContain('On the base case it pays for all of it from *August 2027*.');
  });

  it('says when the cash runs out first, and what it would take', () => {
    const run = changed([
      row('cash_flow_positive_month', 'as-of', null, 'base'),
      row('projected_runway_month', 'as-of', 202707, 'base'),
      row('lowest_projected_balance', 'as-of', -12_345_600, 'base'),
    ]);
    const race = raceView(run)!;
    expect(race.out.base).toBe(8);
    expect(race.say).toContain('but the cash runs out in July 2027');
    expect(race.say).toContain('Only the best case passes break-even');
    expect(race.say).toContain('you would need about *$123,456* more in the bank.');
  });

  it('never says the cash lasts when it is gone already', () => {
    const cases = ['base', 'best', 'worst'] as const;
    const gone = changed([
      ...cases.map((c) => row('projected_runway_month', 'as-of', null, c)),
      ...cases.map((c) => row('projected_runway_months_from_now', 'as-of', null, c)),
      ...cases.map((c) => row('projected_runway_status:out_of_cash_now', 'as-of', 1, c)),
    ]);
    const race = raceView(gone)!;
    expect(race.outNow).toBe(true);
    expect(race.say).toContain(', but the cash has run out already.');
    expect(race.say).not.toContain('lasts');
    expect(mapView(gone)!.say).toBe('You are *out of cash now*.');
    expect(raceView(practiceRun)!.outNow).toBe(false);
  });

  // The review of 23 Dec 2026, item 06. Answer key: Base runs out in October 2027, Worst in May 2027, Best lasts.
  it('marks every case that runs out, and none that lasts', () => {
    const race = raceView(practiceRun)!;
    const month = (i: number | null) => (i === null ? null : race.months[race.past.length + i]);
    expect(month(race.out.base)).toBe('2027-10');
    expect(month(race.out.worst)).toBe('2027-05');
    expect(race.out.best).toBeNull();
  });
});

describe('the burn multiple', () => {
  it('counts a customer who left against the ones who joined', () => {
    // February ends with $300 of MRR and August with $800: $500 more a month, $6,000 a year, for $6,000 burned.
    const view = multipleView(small)!;
    expect(view.six).toEqual({ status: 'multiple', x100: 100, zone: 'good' });
    expect(view.say).toBe(
      'For every *$1* of new yearly revenue you added in the last six months, *$1.00* left the bank.',
    );
    // MRR stood still in March and April. May's rise is $200: $2,400 a year for $1,000.
    expect(view.months.map((m) => multipleWords(m.multiple))).toEqual([
      'MRR didn’t grow',
      'MRR didn’t grow',
      '0.42×',
      '0.83×',
      '0.83×',
      '0.83×',
    ]);
  });

  it('says so when MRR didn’t grow, instead of a number', () => {
    expect(multipleView(practiceRun)!.say).toContain('*didn’t grow*');
  });

  it('waits for seven months of MRR', () => {
    const short = { ...small, results: small.results.filter((r) => r.period >= '2030-03') };
    expect(multipleView(short)).toBeNull();
  });
});

describe('the burn clock', () => {
  it('shares the last whole month out over a day', () => {
    const clock = clockView(small)!;
    // $2,000 in August, three quarters of it to Cedar: 18 hours, from midnight to 18:00.
    expect(clock.day.parts.map((p) => [p.name, partOfDay(p.minutes)])).toEqual([
      ['Cedar Payroll', '18 h'],
      [null, '6 h'],
    ]);
    expect(payingNow(clock.day, 0)).toBe('Cedar Payroll');
    expect(payingNow(clock.day, 18 * 3600 - 1)).toBe('Cedar Payroll');
    expect(payingNow(clock.day, 18 * 3600)).toBeNull();
    // $1,000 from the bank in August's 31 days is $32.26 a day: half of it by noon.
    expect(leftToday(clock, 43_200)).toBe('$16.12');
    expect(leftToday(clock, 0)).toBe('$0.00');
    expect(partOfDay(48)).toBe('48 min');
  });
});

describe('customer layers', () => {
  it('add up to the saved MRR in every month', () => {
    const { layers, months, mrr } = layersView(practiceRun)!;
    const total = months.map((_, i) => layers.map((l) => l.mrr[i]!).reduce((a, b) => a + b, 0));
    expect(total).toEqual(months.map((m) => findResult(practiceRun, 'mrr', m)!.value));
    expect(total.at(-1)).toBe(mrr);
  });

  it('show who left', () => {
    const view = layersView(small)!;
    expect(view.say).toContain('*1 customer left* from January 2030 to August 2030.');
    expect(view.layers).toMatchObject([
      {
        title: 'With you by January 2030',
        customers: '2 customers',
        names: 'Acorn, Birch',
        stayed: 'One has left: Birch',
      },
    ]);
  });
});

describe('when to start raising', () => {
  it.each([
    [
      202802,
      { headline: 'August 2027', urgent: false },
      'Six months before the money runs out in February 2028',
    ],
    [
      202705,
      { headline: 'Now', urgent: true },
      'The money runs out in May 2027, and a round can take six months',
    ],
    [null, { headline: 'No rush', urgent: false }, 'a raise would be for growth'],
  ])('with the money gone in %s', (month, expected, words) => {
    const view = raiseView(changed([row('projected_runway_month', 'as-of', month, 'base')]), 'base')!;
    expect(view).toMatchObject(expected);
    expect(view.text).toContain(words);
  });
});

describe('customers to break even', () => {
  it('is the burn in customers at today’s average', () => {
    // August: $1,000 short, and one customer pays $800, so two more.
    expect(breakEvenWords(small, '2030-08')).toBe(
      'To break even you need *$1,000* more a month: about *2 more customers* at today’s average.',
    );
  });

  it('says nothing when there is no gap', () => {
    expect(breakEvenWords(changed([row('net_cash_burn', '2030-08', -500)], small), '2030-08')).toBeNull();
  });
});
