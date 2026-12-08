// The redesign, step 8 · The Visual Lab's figures, hand-worked on made-up companies (rules.md section 22), and
// checked against the forecast the rest of the app shows, so a chart can never tell a different story.
import { describe, expect, it } from 'vitest';
import {
  computeCustomForecast,
  computeForecast,
  type ForecastHistoryMonth,
  type ForecastInput,
} from './forecast';
import {
  burnMultiple,
  cashToLast,
  customerLayers,
  customersToBreakEven,
  FUTURES,
  leftSinceMidnight,
  pairedChanges,
  revenueCover,
  runwayMap,
  spendingDay,
  startRaising,
  thousandFutures,
} from './visual-lab';

const month = (i: number, moneyIn: number, moneyOut: number): ForecastHistoryMonth => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  income: moneyIn,
  grossBurn: moneyOut,
  cashRevenue: moneyIn,
  cashBurn: moneyOut,
  financingOutflows: 0,
});
/** $300,000 in the bank on 30 June; every month since January took $20,000 in and $50,000 out. */
const flat: ForecastInput = {
  asOf: '2026-06-30',
  availableCash: 30_000_000,
  history: Array.from({ length: 6 }, (_, i) => month(i, 2_000_000, 5_000_000)),
};
/** Money in jumps 20% one month and stays put the next, with spending the other way round. */
const uneven: ForecastInput = {
  ...flat,
  history: (
    [
      [100, 500],
      [120, 500],
      [120, 550],
      [144, 550],
      [144, 605],
      [173, 605],
    ] as const
  ).map(([a, b], i) => month(i, a * 10_000, b * 10_000)),
};
const short: ForecastInput = { ...flat, history: flat.history.slice(0, 5) };
const broke: ForecastInput = { ...flat, availableCash: 0 };

describe('a thousand futures', () => {
  it('are all the base case when every past month was the same', () => {
    // $30,000 a month from $300,000: nothing is left at the end of the tenth month, April 2027.
    const f = thousandFutures(flat)!;
    expect(f).toMatchObject({ count: 1000, changes: 5, runOut: 1000, last: 0, mostOften: '2027-04' });
    const base = computeForecast(flat).scenarios!.base.months;
    f.months.forEach((m, i) => {
      const cash = base[i]!.endingCash;
      expect(m).toEqual({
        month: base[i]!.month,
        p10: cash,
        p25: cash,
        p50: cash,
        p75: cash,
        p90: cash,
        runOut: m.month === '2027-04' ? 1000 : 0,
      });
    });
  });

  it('keep a past month’s two changes together', () => {
    // 100 → 120 is +20% with spending flat; 500 → 550 is +10% with money in flat; 144 → 173 is +20.1389%.
    expect(pairedChanges(uneven.history)).toEqual([
      { revenue: 200_000, cost: 0 },
      { revenue: 0, cost: 100_000 },
      { revenue: 200_000, cost: 0 },
      { revenue: 0, cost: 100_000 },
      { revenue: 201_389, cost: 0 },
    ]);
    // A month after one with no income can't be measured, so it is left out.
    expect(pairedChanges([month(0, 0, 500), month(1, 100, 500), month(2, 100, 600)])).toEqual([
      { revenue: 0, cost: 200_000 },
    ]);
  });

  it('count every future once, stay inside the best and worst that could happen, and never change', () => {
    const f = thousandFutures(uneven)!;
    const counted = f.months.reduce((n, m) => n + m.runOut, 0);
    expect(counted).toBe(f.runOut);
    expect(f.runOut + f.last).toBe(FUTURES);
    // The kindest draw is +20.1389% in and 0% out every month; the harshest, 0% in and +10% out.
    const line = (revenueRatePpm: number, costRatePpm: number) =>
      computeCustomForecast(uneven, { revenueRatePpm, costRatePpm, hires: [] })!.months;
    const [best, worst] = [line(201_389, 0), line(0, 100_000)];
    f.months.forEach((m, i) => {
      const steps = [worst[i]!.endingCash, m.p10, m.p25, m.p50, m.p75, m.p90, best[i]!.endingCash];
      expect(steps).toEqual([...steps].sort((a, b) => a - b));
    });
    const most = Math.max(...f.months.map((m) => m.runOut));
    expect(f.months.find((m) => m.month === f.mostOften)?.runOut ?? 0).toBe(most);
    expect(f.threads.every((t) => t.length === 24)).toBe(true);
    expect(thousandFutures(uneven)).toEqual(f);
  });

  it('take only the days left of a month already under way, like the forecast', () => {
    const half = { ...flat, asOf: '2026-07-15' };
    const first = computeForecast(half).scenarios!.base.months[0]!.endingCash;
    expect(thousandFutures(half)!.months[0]!.p50).toBe(first);
  });

  it.each([
    ['under 6 complete months', short],
    ['no cash', broke],
    ['nothing to replay', { ...flat, history: flat.history.map((m) => ({ ...m, income: 0 })) }],
  ])('aren’t drawn with %s', (_, input) => {
    expect(thousandFutures(input)).toBeNull();
  });
});

describe('the runway map', () => {
  it('says how long the cash lasts at each mix of growth, by hand', () => {
    const map = runwayMap(flat)!;
    // 0% and 0%: ten months, as above. 0% in and +10% out: 35 + 40.5 + 46.55 + 53.205 + 60.5255 + 68.578 = 304.4
    // thousand by month 6, so six months.
    expect(map.months[0]![0]).toBe(10);
    expect(map.months[10]![0]).toBe(6);
    // +20% in, spending flat: 26 + 21.2 + 15.44 + 8.53 + 0.23 = $71,400 out, then money comes in. It lasts.
    expect(map.months[0]![20]).toBeNull();
    expect(map.you).toEqual({ revenue: 0, cost: 0 });
  });

  it.each([
    ['a flat company', flat],
    ['an uneven one', uneven],
  ])('is the Decision Lab’s answer on every square (%s)', (_, input) => {
    const map = runwayMap(input)!;
    expect(map.months).toHaveLength(17);
    map.months.forEach((row, cost) => {
      expect(row).toHaveLength(21);
      row.forEach((months, revenue) => {
        const lab = computeCustomForecast(input, {
          revenueRatePpm: revenue * 10_000,
          costRatePpm: cost * 10_000,
          hires: [],
        })!;
        expect(months).toBe(lab.projectedRunway.monthsFromNow);
      });
    });
  });

  it('finds the least growth that lasts all 24 months', () => {
    const map = runwayMap(flat)!;
    expect(map.toLast).not.toBeNull();
    expect(map.months[0]![map.toLast!]).toBeNull();
    expect(map.months[0]![map.toLast! - 1]).not.toBeNull();
    // Almost no money in: not even 20% a month is enough.
    const tiny = { ...flat, history: flat.history.map((m) => ({ ...m, income: 100, cashRevenue: 100 })) };
    expect(runwayMap(tiny)!.toLast).toBeNull();
  });

  it.each([
    ['under 6 complete months', short],
    ['no cash', broke],
  ])('isn’t drawn with %s', (_, input) => {
    expect(runwayMap(input)).toBeNull();
  });
});

describe('the burn multiple', () => {
  it.each([
    // $60,000 burned; MRR $10,000 → $15,000 is $60,000 more a year: 1.00×.
    ['1×', [3_000_000, 3_000_000], 1_000_000, 1_500_000, { status: 'multiple', x100: 100, zone: 'good' }],
    [
      'a hair under reads as the 1.00× it shows',
      [2_994_000, 3_000_000],
      1_000_000,
      1_500_000,
      { status: 'multiple', x100: 100, zone: 'good' },
    ],
    ['very good', [5_100_000], 1_000_000, 1_500_000, { status: 'multiple', x100: 85, zone: 'very_good' }],
    ['worth watching', [12_000_000], 1_000_000, 1_500_000, { status: 'multiple', x100: 200, zone: 'watch' }],
    ['too hot', [18_000_000], 1_000_000, 1_500_000, { status: 'multiple', x100: 300, zone: 'hot' }],
    [
      'not burning: a good month outweighs a bad one',
      [2_000_000, -2_000_000],
      1,
      2,
      { status: 'not_burning' },
    ],
    ['MRR stood still', [3_000_000], 1_000_000, 1_000_000, { status: 'not_growing' }],
    ['customers left: MRR fell', [3_000_000], 1_000_000, 900_000, { status: 'not_growing' }],
  ])('%s', (_, burned, before, after, expected) => {
    expect(burnMultiple(burned, before, after)).toEqual(expected);
  });
});

describe('the race to break-even', () => {
  it('is how much of money out money in pays for', () => {
    expect(revenueCover(6_800_000, 10_000_000)).toBe(6_800);
    expect(revenueCover(12_000_000, 10_000_000)).toBe(12_000);
    expect(revenueCover(100, 0)).toBeNull();
  });

  it('needs as much more cash as the lowest balance is below zero', () => {
    // $300,000 − 24 × $30,000 = −$420,000; with $420,000 more it would just last.
    const lowest = computeForecast(flat).scenarios!.base.lowestBalance.cents;
    expect(cashToLast(lowest)).toBe(42_000_000);
    expect(cashToLast(5_000)).toBeNull();
  });
});

describe('the burn clock', () => {
  it('lays a month’s spending around one day', () => {
    // $30,000 in a 30-day month is $1,000 a day. Rent's $15,000 is half of it: 12 hours.
    const day = spendingDay('2026-11', 3_000_000, 600_000, [
      { name: 'Tools', cents: 300_000 },
      { name: 'Rent', cents: 1_500_000 },
      { name: 'A refund', cents: -5_000 },
    ])!;
    expect(day).toEqual({
      perDay: 100_000,
      perHour: 4_167,
      fromBankPerDay: 20_000,
      parts: [
        { name: 'Rent', cents: 1_500_000, minutes: 720, fromPpm: 0, toPpm: 500_000 },
        { name: 'Tools', cents: 300_000, minutes: 144, fromPpm: 500_000, toPpm: 600_000 },
        { name: null, cents: 1_200_000, minutes: 576, fromPpm: 600_000, toPpm: 1_000_000 },
      ],
    });
  });

  it('names the biggest few, and has no "everyone else" when that is everyone', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((name) => ({ name, cents: 100 }));
    expect(spendingDay('2026-11', 500, 0, five)!.parts.map((p) => p.name)).toEqual([
      'a',
      'b',
      'c',
      'd',
      null,
    ]);
    expect(spendingDay('2026-11', 200, 0, five.slice(0, 2))!.parts.map((p) => p.name)).toEqual(['a', 'b']);
  });

  it('isn’t drawn with nothing spent, or when the vendors come to more than the month', () => {
    expect(spendingDay('2026-11', 0, 0, [])).toBeNull();
    expect(spendingDay('2026-11', 100, 0, [{ name: 'a', cents: 200 }])).toBeNull();
  });

  it('counts what has left the bank since midnight', () => {
    // $3,000 a month is $100 a day: $50 by noon, and all of it by midnight.
    expect(leftSinceMidnight('2026-11', 300_000, 43_200)).toBe(5_000);
    expect(leftSinceMidnight('2026-11', 300_000, 86_400)).toBe(10_000);
    expect(leftSinceMidnight('2026-11', 300_000, 0.9)).toBe(0);
    expect(leftSinceMidnight('2026-11', -300_000, 43_200)).toBe(0);
  });
});

describe('customer layers', () => {
  const months = ['2026-01', '2026-02', '2026-03'];
  const row = (customer: string, m: string, mrr: number) => ({ customer, month: m, mrr });

  it('stack MRR by the month each customer first paid, and thin when one leaves', () => {
    const rows = [
      row('a', '2026-01', 100),
      row('a', '2026-02', 100),
      row('a', '2026-03', 100),
      row('b', '2026-01', 50),
      row('c', '2026-02', 30),
      row('c', '2026-03', 40),
      row('late', '2026-04', 999), // outside the months shown
    ];
    expect(customerLayers(rows, months)).toEqual([
      { joined: '2026-01', customers: ['a', 'b'], left: ['b'], mrr: [150, 100, 100] },
      { joined: '2026-02', customers: ['c'], left: [], mrr: [0, 30, 40] },
    ]);
  });

  it('keep a customer who comes back in their first layer', () => {
    const rows = [row('a', '2026-01', 100), row('a', '2026-03', 80)];
    expect(customerLayers(rows, months)).toEqual([
      { joined: '2026-01', customers: ['a'], left: [], mrr: [100, 0, 80] },
    ]);
  });

  it('are none with no customers', () => {
    expect(customerLayers([row('a', '2026-01', 0)], months)).toEqual([]);
  });
});

describe('when to start raising', () => {
  it.each([
    ['six months before the money runs out', '2027-08', '2026-12-07', { month: '2027-02', now: false }],
    ['now, when that month is here', '2027-06', '2026-12-07', { month: '2026-12', now: true }],
    ['now, when it has gone', '2027-03', '2026-12-31', { month: '2026-09', now: true }],
  ])('%s', (_, runsOut, asOf, expected) => {
    expect(startRaising(runsOut, asOf)).toEqual(expected);
  });
});

describe('customers to break even', () => {
  it.each([
    // $41,000 a month to find; 40 customers pay $80,000, so $2,000 each: 20.5, so 21.
    ['rounded up', 4_100_000, 8_000_000, 40, 21],
    ['exactly', 4_000_000, 8_000_000, 40, 20],
    ['none when not burning', 0, 8_000_000, 40, null],
    ['none with no customers', 4_000_000, 0, 0, null],
  ])('%s', (_, burn, mrr, customers, expected) => {
    expect(customersToBreakEven(burn, mrr, customers)).toBe(expected);
  });
});
