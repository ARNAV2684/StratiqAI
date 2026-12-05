// S13.3.1, S13.3.4 · The morning email's logic: who is due, what goes in, the gate, and never twice.
// Companies, people and items below are made up for the test (lessons E52, E53); the practice run's
// figures are the answer key's ($736,461 cash, runway until November 2027, S13 chunk C's test run).
import { describe, expect, it } from 'vitest';
import type { UnsentItem } from '@stratiq/db/action-items';
import type { SavedResult } from '@stratiq/db/engine-runs';
import { memorySender } from '@stratiq/email';
import { practiceSource } from '../checks/memory.testing';
import {
  dollars,
  dueCompanies,
  emailItems,
  itemLink,
  localClock,
  monthName,
  runFigures,
  sendMorningEmail,
  type MorningCompany,
  type MorningDeps,
  type Recipient,
} from './morning-email';
import { allowedRecipients } from './morning-supabase';

const APP = 'https://app.example.test';
const ACME: MorningCompany = {
  id: 'company-1',
  name: 'Example Robotics',
  timezone: 'Asia/Kolkata',
  status: 'active',
  deletedAt: null,
};
/** 7:00 in Kolkata (UTC+5:30) on each pretend day. */
const MORNING = (day: number) => new Date(`2026-12-0${day}T01:30:00Z`);

describe('the clock and who is due (S13.3.1)', () => {
  it("reads the company's own clock", () => {
    expect(localClock(MORNING(4), 'Asia/Kolkata')).toEqual({
      date: '2026-12-04',
      hour: 7,
      dayLabel: 'Friday, December 4',
    });
    // 12:00 UTC is 7 a.m. in New York in December, and already the next day nowhere.
    expect(localClock(new Date('2026-12-04T12:00:00Z'), 'America/New_York')?.hour).toBe(7);
    expect(localClock(MORNING(4), 'Not/AZone')).toBeNull();
  });

  it('starts only companies at 7 a.m. on their own clock, in use and not deleted', () => {
    const at = MORNING(4);
    const companies: MorningCompany[] = [
      ACME,
      { ...ACME, id: 'onboarding', status: 'onboarding' },
      { ...ACME, id: 'new-york', timezone: 'America/New_York' },
      { ...ACME, id: 'paused', status: 'paused' },
      { ...ACME, id: 'invited', status: 'invited' },
      { ...ACME, id: 'deleted', deletedAt: '2026-12-01T00:00:00Z' },
      { ...ACME, id: 'bad-zone', timezone: 'Not/AZone' },
    ];
    expect(dueCompanies(companies, at)).toEqual([
      { companyId: 'company-1', localDate: '2026-12-04' },
      { companyId: 'onboarding', localDate: '2026-12-04' },
    ]);
  });
});

describe('the figures, formatted only (rule 6)', () => {
  const row = (metric: string, value: number | null, scenario = '', period = 'as-of'): SavedResult => ({
    metric,
    period,
    scenario,
    value,
    unit: 'cents',
    label: metric,
  });

  it("reads the practice run's headline and runway as the screens show them", async () => {
    const { source } = practiceSource();
    const run = await source.latestRun('company-1');
    const figures = runFigures(await source.results('company-1', run!.id, {}));
    expect(figures.headline.label).toBe('Available Cash');
    expect(figures.headline.value).toMatch(/^\$736,461\.\d\d$/);
    // Base never runs out on the practice company and turns cash-flow positive by October 2027 (ADR-0101).
    expect(figures.runway).toEqual({ kind: 'positive', month: 'October 2027' });
  });

  it('keeps the runway cases apart (lesson E58)', () => {
    expect(
      runFigures([
        row('projected_runway_status:cash_flow_positive', 1, 'base'),
        row('cash_flow_positive_month', 202710, 'base'),
      ]).runway,
    ).toEqual({ kind: 'positive', month: 'October 2027' });
    expect(
      runFigures([
        row('projected_runway_status:more_than_24_months', 1, 'base'),
        row('forecast_ending_cash', 5, 'base', '2026-12'),
        row('forecast_ending_cash', 5, 'base', '2028-11'),
        row('forecast_ending_cash', 5, 'best', '2029-01'),
      ]).runway,
    ).toEqual({ kind: 'beyond', month: 'November 2028' });
    expect(runFigures([row('projected_runway_status:out_of_cash_now', 1, 'base')]).runway).toEqual({
      kind: 'below_zero',
    });
    // Only the Base case speaks for the email.
    expect(runFigures([row('projected_runway_status:out_of_cash_now', 1, 'worst')]).runway).toEqual({
      kind: 'unknown',
    });
    expect(runFigures([]).runway).toEqual({ kind: 'unknown' });
  });

  it('says "not ready yet" when there is no saved cash, and never works one out', () => {
    expect(runFigures([]).headline).toEqual({ label: 'Available Cash', value: 'Not ready yet' });
    expect(runFigures([row('available_cash', 41238017)]).headline.value).toBe('$412,380.17');
  });

  it('writes months and dollars as people read them', () => {
    expect(monthName(202711)).toBe('November 2027');
    expect(monthName('2028-01')).toBe('January 2028');
    expect(monthName(202713)).toBeNull();
    expect(monthName(null)).toBeNull();
    expect(dollars(-120000)).toBe('-$1,200.00');
  });
});

const item = (id: string, priority: 'high' | 'medium', viewTarget: UnsentItem['viewTarget'] = {}) => ({
  id,
  priority,
  title: `Title ${id}`,
  message: `Message ${id}.`,
  fix: `Fix ${id}.`,
  viewTarget,
});

describe("each item's button", () => {
  it('opens the page, the records behind the number, or the list', () => {
    expect(itemLink(APP, item('a', 'high', { kind: 'page', page: 'connections' }))).toEqual({
      url: `${APP}/connections`,
      action: 'Open Connections',
    });
    expect(itemLink(APP, item('b', 'medium', { kind: 'page', page: 'cash' })).url).toBe(`${APP}/forecast`);
    const records = itemLink(
      APP,
      item('c', 'medium', {
        kind: 'records',
        metric: 'possible_duplicate:1310',
        period: 'as-of',
        scenario: '',
      }),
    );
    expect(records).toEqual({
      url: `${APP}/rows?metric=possible_duplicate%3A1310&period=as-of&scenario=&label=Title+c`,
    });
    expect(itemLink(APP, item('d', 'medium', { kind: 'page', page: 'nowhere' })).url).toBe(`${APP}/alerts`);
  });

  it('puts High before Medium, oldest first within each', () => {
    const order = emailItems(APP, [
      item('m1', 'medium'),
      item('h1', 'high'),
      item('m2', 'medium'),
      item('h2', 'high'),
    ]);
    expect(order.map((i) => i.title)).toEqual(['Title h1', 'Title h2', 'Title m1', 'Title m2']);
  });
});

/** In-memory stand-ins for the morning email's reads and writes. */
function world(opts: { recipients?: Recipient[]; allowed?: string; summary?: boolean } = {}) {
  type Row = UnsentItem & {
    status: 'open' | 'dismissed' | 'resolved';
    inEmail: boolean;
    emailedAt: string | null;
  };
  const rows: Row[] = [];
  const sender = memorySender();
  const { source } = practiceSource();
  const add = (i: UnsentItem, over: Partial<Row> = {}) =>
    rows.push({ ...i, status: 'open', inEmail: true, emailedAt: null, ...over });
  const deps: MorningDeps = {
    companies: { list: async () => [ACME], get: async (id) => (id === ACME.id ? ACME : null) },
    recipients: async () =>
      opts.recipients ?? [
        { email: 'Owner@Example.test', fullName: 'Sam Owner' },
        { email: 'admin@example.test', fullName: null },
      ],
    items: {
      unsent: async () =>
        rows
          .filter((r) => r.status === 'open' && r.inEmail && r.emailedAt === null)
          .map(({ id, priority, title, message, fix, viewTarget }) => ({
            id,
            priority,
            title,
            message,
            fix,
            viewTarget,
          })),
      markEmailed: async (_c, ids, now) => {
        for (const r of rows)
          if (ids.includes(r.id) && r.status === 'open' && r.emailedAt === null) r.emailedAt = now;
      },
    },
    engine: source,
    sender,
    appUrl: APP,
    allowedTo: allowedRecipients(opts.allowed ?? 'owner@example.test, admin@example.test'),
    dailySummary: async () => opts.summary ?? false,
  };
  return { deps, rows, add, sender };
}

describe('three pretend mornings (S13.3.1, S13.3.4)', () => {
  it('emails each item once, and nothing on a morning with nothing new', async () => {
    const w = world();

    // Day 1: two new items, a Medium seen first and a High; one Low and one not for the email stay out.
    w.add(item('dup', 'medium'));
    w.add(item('stripe', 'high', { kind: 'page', page: 'connections' }));
    w.add(item('not-in-email', 'medium'), { inEmail: false });
    w.add(item('dismissed', 'high'), { status: 'dismissed' });
    expect(await sendMorningEmail(w.deps, ACME.id, MORNING(1))).toEqual({
      status: 'sent',
      sent: 2,
      held: 0,
      items: 2,
    });
    expect(w.sender.sent.map((m) => m.to)).toEqual(['Owner@Example.test', 'admin@example.test']);
    const day1 = w.sender.sent[0]!;
    expect(day1.subject).toBe('Your morning at Example Robotics: 2 things need you');
    expect(day1.text).toContain('Good morning, Sam.');
    expect(day1.text).toContain('Tuesday, December 1');
    expect(day1.text!.indexOf('Title stripe')).toBeLessThan(day1.text!.indexOf('Title dup'));
    expect(day1.text).toContain(
      "Your money doesn't run out on the forecast: you turn cash-flow positive by October 2027.",
    );
    expect(day1.text).not.toContain('not-in-email');
    expect(day1.tag).toBe('morning');
    expect(w.rows.filter((r) => r.emailedAt !== null).map((r) => r.id)).toEqual(['dup', 'stripe']);

    // Day 2: one new item; the two from day 1 are not sent again.
    w.add(item('refund', 'medium'));
    expect(await sendMorningEmail(w.deps, ACME.id, MORNING(2))).toMatchObject({ status: 'sent', items: 1 });
    const day2 = w.sender.sent[2]!;
    expect(day2.subject).toBe('Your morning at Example Robotics: 1 thing needs you');
    expect(day2.text).toContain('Title refund');
    expect(day2.text).not.toContain('Title dup');
    expect(day2.text).not.toContain('Title stripe');

    // Day 3: nothing new, so no email (S13.3.4).
    expect(await sendMorningEmail(w.deps, ACME.id, MORNING(3))).toEqual({ status: 'nothing-new' });
    expect(w.sender.sent).toHaveLength(4);
  });

  it('sends "nothing new" only to a company that asked for a daily summary', async () => {
    const w = world({ summary: true });
    expect(await sendMorningEmail(w.deps, ACME.id, MORNING(3))).toMatchObject({ status: 'sent', items: 0 });
    expect(w.sender.sent[0]!.text).toContain('Nothing new needs you today.');
  });
});

describe('the safety gate (test addresses only)', () => {
  it('holds everyone not on the list, and sends to the rest', async () => {
    const w = world({ allowed: 'owner@example.test' });
    w.add(item('a', 'high'));
    expect(await sendMorningEmail(w.deps, ACME.id, MORNING(1))).toEqual({
      status: 'sent',
      sent: 1,
      held: 1,
      items: 1,
    });
    expect(w.sender.sent.map((m) => m.to)).toEqual(['Owner@Example.test']);
  });

  it('sends nothing and keeps the items unsent when nobody is on the list', async () => {
    const w = world({ allowed: '' });
    w.add(item('a', 'high'));
    expect(await sendMorningEmail(w.deps, ACME.id, MORNING(1))).toEqual({
      status: 'held',
      held: 2,
      items: 1,
    });
    expect(w.sender.sent).toHaveLength(0);
    expect(w.rows[0]!.emailedAt).toBeNull();
  });

  it('reads the list of test addresses loosely, and nothing else', () => {
    expect([...allowedRecipients(' A@Example.test ,b@example.test,,not-an-address')]).toEqual([
      'a@example.test',
      'b@example.test',
    ]);
    expect(allowedRecipients(undefined).size).toBe(0);
  });
});

describe('when it cannot send', () => {
  it('marks nothing and fails, so the job tries again', async () => {
    const w = world();
    w.add(item('a', 'high'));
    w.deps.sender = {
      adapter: 'memory',
      send: async () => ({ ok: false, adapter: 'memory', error: 'down' }),
    };
    await expect(sendMorningEmail(w.deps, ACME.id, MORNING(1))).rejects.toThrow(
      'No morning email could be sent.',
    );
    expect(w.rows[0]!.emailedAt).toBeNull();
  });

  it('skips a company that is gone or not in use', async () => {
    const w = world();
    expect(await sendMorningEmail(w.deps, 'other', MORNING(1))).toMatchObject({ status: 'skipped' });
    w.deps.companies.get = async () => ({ ...ACME, status: 'closed' });
    expect(await sendMorningEmail(w.deps, ACME.id, MORNING(1))).toMatchObject({ status: 'skipped' });
  });
});
