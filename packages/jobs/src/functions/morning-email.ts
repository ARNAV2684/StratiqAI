/**
 * S13.3.1, S13.3.4 · The morning email, as plain logic: which companies are due, what goes in, who gets it,
 * and stamping what was sent. The Inngest wiring is in `functions/morning.ts`.
 *
 * - Once an hour, every company whose own clock (`companies.timezone`) reads 7 in the morning is due
 *   (Arnav, 4 Dec 2026: "7:00 am"). One email per company and local day: the wiring names each start by
 *   company and day, so Inngest refuses a second one.
 * - What goes in: open High and Medium items marked for the email and never emailed, oldest first, High
 *   before Medium. The headline (available cash) and the runway come from the company's newest good saved
 *   run (rule 6); this file only formats them.
 * - Never twice: after a send succeeds, its items are stamped `emailed_at`.
 * - Nothing new: no email, unless the company asked for a daily summary (S13.3.3, chunk F; off until then).
 * - Who gets it: the company's owners and admins (Arnav, 4 Dec 2026), until chunk F's settings.
 * - The safety gate: until the real sending domain and team inbox exist, mail goes only to the test
 *   addresses on `MORNING_EMAIL_TEST_RECIPIENTS`. Anyone else is held and counted, and the items stay unsent.
 */
import type { UnsentItem } from '@stratiq/db/action-items';
import type { EngineReadSource, SavedResult } from '@stratiq/db/engine-runs';
import type { EmailSender, MorningEmailProps, MorningItem, MorningRunway } from '@stratiq/email';
import { renderEmail } from '@stratiq/email';

/** The morning hour, on each company's own clock (Arnav, 4 Dec 2026). */
export const MORNING_HOUR = 7;

/** The companies that get a morning email at all: set up or in use, not deleted. */
const EMAILED_STATUSES = new Set(['onboarding', 'active']);

export interface MorningCompany {
  id: string;
  name: string;
  timezone: string;
  status: string;
  deletedAt: string | null;
}

export interface Recipient {
  email: string;
  fullName: string | null;
}

export interface MorningDeps {
  companies: {
    /** Every company, for the hourly pass. */
    list(): Promise<MorningCompany[]>;
    get(companyId: string): Promise<MorningCompany | null>;
  };
  /** The company's owners and admins, with their profile email. */
  recipients(companyId: string): Promise<Recipient[]>;
  items: {
    unsent(companyId: string): Promise<UnsentItem[]>;
    markEmailed(companyId: string, ids: readonly string[], now: string): Promise<void>;
  };
  engine: EngineReadSource;
  sender: EmailSender;
  /** The client app's address, for the email's links. */
  appUrl: string;
  /** The test addresses mail may go to (lower case). Everyone else is held. */
  allowedTo: ReadonlySet<string>;
  /** Whether the company asked for an email even when nothing is new (S13.3.3; false until chunk F). */
  dailySummary(companyId: string): Promise<boolean>;
}

/** A moment on a company's own clock. Null when the time zone is not one the runtime knows. */
export function localClock(
  now: Date,
  timezone: string,
): { date: string; hour: number; dayLabel: string } | null {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return null;
  }
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const dayLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now);
  return { date: `${part('year')}-${part('month')}-${part('day')}`, hour: Number(part('hour')), dayLabel };
}

/** The companies whose own clock reads the morning hour now, each with its local date. */
export function dueCompanies(
  companies: readonly MorningCompany[],
  now: Date,
): { companyId: string; localDate: string }[] {
  return companies.flatMap((c) => {
    if (c.deletedAt !== null || !EMAILED_STATUSES.has(c.status)) return [];
    const clock = localClock(now, c.timezone);
    return clock && clock.hour === MORNING_HOUR ? [{ companyId: c.id, localDate: clock.date }] : [];
  });
}

const PAGE_PATHS: Record<string, string> = {
  connections: '/connections',
  cash: '/forecast',
  forecast: '/forecast',
  revenue: '/revenue',
};
const PAGE_ACTIONS: Record<string, string> = {
  connections: 'Open Connections',
  cash: 'Open Cash Forecast',
  forecast: 'Open Cash Forecast',
  revenue: 'Open Revenue',
};

const obj = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** Where an item's button goes, from its stored "View records" target (checks/types.ts `View`). */
export function itemLink(appUrl: string, item: UnsentItem): { url: string; action?: string } {
  const view = obj(item.viewTarget);
  if (view?.kind === 'page' && typeof view.page === 'string' && PAGE_PATHS[view.page])
    return { url: `${appUrl}${PAGE_PATHS[view.page]}`, action: PAGE_ACTIONS[view.page] };
  if (
    view?.kind === 'records' &&
    typeof view.metric === 'string' &&
    typeof view.period === 'string' &&
    typeof view.scenario === 'string'
  ) {
    const q = new URLSearchParams({
      metric: view.metric,
      period: view.period,
      scenario: view.scenario,
      label: item.title,
    });
    return { url: `${appUrl}/rows?${q.toString()}` };
  }
  return { url: `${appUrl}/alerts` };
}

/** High before Medium; within a priority, the order the list gave (oldest first). */
export function emailItems(appUrl: string, items: readonly UnsentItem[]): MorningItem[] {
  const rank = (i: UnsentItem) => (i.priority === 'high' ? 0 : 1);
  return [...items]
    .map((item, n) => ({ item, n }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.n - b.n)
    .map(({ item }) => ({
      priority: item.priority,
      title: item.title,
      message: item.message,
      ...itemLink(appUrl, item),
    }));
}

const AS_OF = 'as-of';
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** A saved `yyyymm` (202711) or `YYYY-MM` period as "November 2027"; null when it is neither. */
export function monthName(v: number | string | null | undefined): string | null {
  const s = typeof v === 'number' ? String(v) : (v ?? '');
  const m = /^(\d{4})-?(\d{2})$/.exec(s);
  const month = m ? Number(m[2]) : 0;
  return m && month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${m[1]}` : null;
}

/** Saved cents as dollars: 41238017 → "$412,380.17". */
export function dollars(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

/** The headline and the runway from a saved run's rows (the Base case), formatted only. */
export function runFigures(rows: readonly SavedResult[]): {
  headline: MorningEmailProps['headline'];
  runway: MorningRunway;
} {
  const at = (metric: string, scenario = '') =>
    rows.find((r) => r.metric === metric && r.period === AS_OF && r.scenario === scenario);
  const cash = at('available_cash')?.value;
  const headline = {
    label: 'Available Cash',
    value: typeof cash === 'number' ? dollars(cash) : 'Not ready yet',
  };
  const status = rows.find(
    (r) => r.metric.startsWith('projected_runway_status:') && r.scenario === 'base' && r.value === 1,
  );
  let runway: MorningRunway = { kind: 'unknown' };
  if (status?.metric === 'projected_runway_status:out_of_cash_now') runway = { kind: 'below_zero' };
  else if (status?.metric === 'projected_runway_status:runs_out') {
    const month = monthName(at('projected_runway_month', 'base')?.value);
    if (month) runway = { kind: 'until', month };
  } else if (status?.metric === 'projected_runway_status:cash_flow_positive') {
    // ADR-0101: cash never runs out; the month the Base forecast turns cash-flow positive.
    const month = monthName(at('cash_flow_positive_month', 'base')?.value);
    if (month) runway = { kind: 'positive', month };
  } else if (status?.metric === 'projected_runway_status:more_than_24_months') {
    const last = rows
      .filter((r) => r.metric === 'forecast_ending_cash' && r.scenario === 'base')
      .map((r) => r.period)
      .sort()
      .at(-1);
    const month = monthName(last);
    if (month) runway = { kind: 'beyond', month };
  }
  return { headline, runway };
}

/** The figures of the newest good run; "not ready" when the company has none yet. */
async function latestFigures(engine: EngineReadSource, companyId: string) {
  const run = await engine.latestRun(companyId);
  if (!run) return runFigures([]);
  const [asOf, forecast] = await Promise.all([
    engine.results(companyId, run.id, { period: AS_OF }),
    engine.results(companyId, run.id, { metric: 'forecast_ending_cash', scenario: 'base' }),
  ]);
  return runFigures([...asOf, ...forecast]);
}

const firstName = (fullName: string | null) => fullName?.trim().split(/\s+/)[0] || undefined;

export type MorningOutcome =
  | { status: 'sent'; sent: number; held: number; items: number }
  | { status: 'held'; held: number; items: number }
  | { status: 'nothing-new' }
  | { status: 'skipped'; reason: string };

/** One company's morning email, on its own clock at `now`. */
export async function sendMorningEmail(
  deps: MorningDeps,
  companyId: string,
  now: Date,
): Promise<MorningOutcome> {
  const company = await deps.companies.get(companyId);
  if (!company || company.deletedAt !== null || !EMAILED_STATUSES.has(company.status))
    return { status: 'skipped', reason: 'the company is not one that gets the email' };
  const clock = localClock(now, company.timezone);
  if (!clock) return { status: 'skipped', reason: 'the company time zone is unknown' };

  const unsent = await deps.items.unsent(companyId);
  if (unsent.length === 0 && !(await deps.dailySummary(companyId))) return { status: 'nothing-new' };

  const recipients = await deps.recipients(companyId);
  const allowed = recipients.filter((r) => deps.allowedTo.has(r.email.trim().toLowerCase()));
  const held = recipients.length - allowed.length;
  if (allowed.length === 0) return { status: 'held', held, items: unsent.length };

  const { headline, runway } = await latestFigures(deps.engine, companyId);
  const base: Omit<MorningEmailProps, 'founderFirstName'> = {
    companyName: company.name,
    dayLabel: clock.dayLabel,
    headline,
    runway,
    items: emailItems(deps.appUrl, unsent),
    appUrl: `${deps.appUrl}/command`,
    settingsUrl: `${deps.appUrl}/settings`,
  };

  let sent = 0;
  for (const r of allowed) {
    const name = firstName(r.fullName);
    const email = await renderEmail('morning', name ? { ...base, founderFirstName: name } : base);
    const result = await deps.sender.send({
      to: r.email,
      subject: email.subject,
      html: email.html,
      text: email.text,
      tag: 'morning',
    });
    if (result.ok) sent += 1;
  }
  if (sent === 0) throw new Error('No morning email could be sent.');
  await deps.items.markEmailed(
    companyId,
    unsent.map((i) => i.id),
    now.toISOString(),
  );
  return { status: 'sent', sent, held, items: unsent.length };
}
