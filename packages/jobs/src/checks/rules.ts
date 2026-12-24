/**
 * S13 chunk C · The rules of docs/engine/checks.md, one function each (S13.1.1–S13.1.3, S13.5.2, S13.5.3).
 *
 * Every rule reads the input and returns its findings. Numbers in a message are saved figures written
 * out (format.ts); the only comparisons are a saved figure against the threshold the catalogue names.
 * `runway_moved` (S13.5.6) is Wave 5's and is not here.
 */
import { failedUpdate, type SavedResult } from '@stratiq/db/engine-runs';
import {
  dateName,
  daysBetween,
  money,
  monthName,
  percentFromBp,
  percentFromPpm,
  SOURCE_NAME,
} from './format';
import type { CheckInput, Finding, Priority } from './types';

/** The catalogue's version line (checks.md). Changing when a rule fires or its priority changes it. */
export const CHECKS_VERSION = 'checks 2026.12.03-1';

/** Each rule, its priority and its version (every rule starts at 1). */
export const RULES = {
  connection_broken: { priority: 'high', version: 1 },
  data_out_of_date: { priority: 'high', version: 1 },
  data_check_failed: { priority: 'high', version: 1 },
  engine_run_failed: { priority: 'high', version: 1 },
  out_of_cash_now: { priority: 'high', version: 1 },
  possible_duplicate: { priority: 'medium', version: 1 },
  possible_double_refund: { priority: 'medium', version: 1 },
  revenue_gap: { priority: 'medium', version: 1 },
  growth_capped: { priority: 'medium', version: 1 },
  bank_account_to_confirm: { priority: 'medium', version: 1 },
  non_usd_left_out: { priority: 'medium', version: 1 },
  customer_concentration: { priority: 'medium', version: 1 },
  uncategorised_share: { priority: 'low', version: 1 },
  setup_entry: { priority: 'low', version: 1 },
  test_mode_ignored: { priority: 'low', version: 1 },
  good_news: { priority: 'good_news', version: 1 },
} as const satisfies Record<string, { priority: Priority; version: number }>;

export type RuleId = keyof typeof RULES;

/** "Out of date" means no good sync for 36 hours (S6.5.2; the Connections page uses the same line). */
export const STALE_AFTER_MS = 36 * 3600_000;
/** Customer concentration: the top 3 above half of MRR (Arnav, 30 Nov 2026), in basis points. */
export const CONCENTRATION_BP = 5_000;
/** Good news: a plan or cost must move by at least 10% (Arnav, 3 Dec 2026: "Only 10% or more"). */
export const GOOD_NEWS_MIN_BP = 1_000;

function finding(
  rule: RuleId,
  key: string,
  parts: Pick<Finding, 'title' | 'message' | 'fix' | 'view'>,
): Finding {
  const { priority, version } = RULES[rule];
  return {
    rule,
    ruleVersion: version,
    priority,
    key: `${rule}:${key}`,
    ...parts,
    inEmail: priority === 'high' || priority === 'medium' || priority === 'good_news',
  };
}

/** The saved rows, looked up by metric, period and scenario. Lookups only. */
export class Rows {
  private readonly byKey = new Map<string, SavedResult>();
  constructor(readonly all: readonly SavedResult[]) {
    for (const r of all) this.byKey.set(`${r.metric}|${r.period}|${r.scenario}`, r);
  }
  get(metric: string, period: string, scenario = ''): SavedResult | undefined {
    return this.byKey.get(`${metric}|${period}|${scenario}`);
  }
  value(metric: string, period: string, scenario = ''): number | null {
    return this.get(metric, period, scenario)?.value ?? null;
  }
  withPrefix(prefix: string, period?: string): SavedResult[] {
    return this.all.filter(
      (r) => r.metric.startsWith(prefix) && (period === undefined || r.period === period),
    );
  }
}

const AS_OF = 'as-of';
const keyOf = (metric: string) => metric.slice(metric.indexOf(':') + 1);

// ----- High ---------------------------------------------------------------------------------------

export function connectionBroken(input: CheckInput): Finding[] {
  return input.connections
    .filter((c) => c.status === 'disconnected' || c.status === 'error')
    .map((c) => {
      const name = SOURCE_NAME[c.source];
      const since = c.lastGoodSyncAt
        ? `They still show what we read on ${dateName(c.lastGoodSyncAt)}.`
        : 'They still show what we read before.';
      return finding('connection_broken', c.source, {
        title: `${name} isn't connected`,
        message: `${name} isn't connected any more, so your numbers stop updating. ${since}`,
        fix: `Reconnect ${name} on the Connections page.`,
        view: { kind: 'page', page: 'connections' },
      });
    });
}

export function dataOutOfDate(input: CheckInput): Finding[] {
  const now = Date.parse(input.now);
  return input.connections
    .filter((c) => c.status === 'connected')
    .filter((c) => {
      // A first load still under way is not out of date: count from when the source was connected.
      const since = c.lastGoodSyncAt ?? c.connectedAt;
      const stale = since !== null && now - Date.parse(since) > STALE_AFTER_MS;
      return c.lastSyncFailed || stale;
    })
    .map((c) => {
      const name = SOURCE_NAME[c.source];
      const since = c.lastGoodSyncAt ? ` since ${dateName(c.lastGoodSyncAt)}` : '';
      return finding('data_out_of_date', c.source, {
        title: `${name} data may be out of date`,
        message: `We couldn't update your ${name} data${since}. Your numbers use what we read then.`,
        fix: `Press "Refresh now" on the Connections page. If it fails again, reconnect ${name}.`,
        view: { kind: 'page', page: 'connections' },
      });
    });
}

const DATA_CHECK_ROW = {
  rollforward: 'rollforward_breaks',
  pnl: 'pnl_tieout_mismatches',
  cash: 'cash_tieout_mismatches',
};

export function dataCheckFailed(input: CheckInput, rows: Rows): Finding[] {
  const fix = (date: string) =>
    `Press "Refresh now" first: an entry edited in QuickBooks during a sync can cause this. If it stays, check the entries around ${date} in QuickBooks, and tell us.`;
  // The run decides whether a check found a gap; the places come from that check's source rows.
  const found = (check: keyof typeof DATA_CHECK_ROW) => (rows.value(DATA_CHECK_ROW[check], AS_OF) ?? 0) > 0;
  return input.details.dataCheckPlaces
    .filter((p) => found(p.check))
    .map((p) => {
      if (p.check === 'rollforward')
        return finding('data_check_failed', `rollforward:${p.accountId}`, {
          title: `${p.account}'s balances don't add up`,
          message: `The balances we read for ${p.account} don't add up from one entry to the next (from ${dateName(p.fromDate)}). Numbers that use this account may be off.`,
          fix: fix(dateName(p.fromDate)),
          view: { kind: 'records', metric: DATA_CHECK_ROW.rollforward, period: AS_OF, scenario: '' },
        });
      if (p.check === 'pnl')
        return finding('data_check_failed', `pnl:${p.month}:${p.line}`, {
          title: `${p.line} for ${monthName(p.month)} doesn't match QuickBooks`,
          message: `Our ${p.line} for ${monthName(p.month)} is ${money(p.oursCents)}; QuickBooks' own report says ${money(p.theirsCents)}.`,
          fix: fix(monthName(p.month)),
          view: { kind: 'records', metric: DATA_CHECK_ROW.pnl, period: AS_OF, scenario: '' },
        });
      return finding('data_check_failed', `cash:${p.month}`, {
        title: `Cash at the end of ${monthName(p.month)} doesn't match QuickBooks`,
        message: `Our cash at the end of ${monthName(p.month)} is ${money(p.oursCents)}; QuickBooks' balance sheet says ${money(p.theirsCents)}.`,
        fix: fix(monthName(p.month)),
        view: { kind: 'records', metric: DATA_CHECK_ROW.cash, period: AS_OF, scenario: '' },
      });
    });
}

export function engineRunFailed(input: CheckInput): Finding[] {
  const failed = failedUpdate(input.newestRun, input.lastGoodRun);
  if (!failed) return [];
  const message = input.lastGoodRun
    ? `We couldn't work out today's numbers. You're seeing the numbers from ${dateName(input.lastGoodRun.createdAt)}.`
    : "We couldn't work out your numbers yet.";
  return [
    finding('engine_run_failed', 'company', {
      title: "Today's numbers didn't update",
      message,
      fix: 'Nothing for you to do: the next sync tries again. To try now, press "Refresh now".',
      view: { kind: 'page', page: 'connections' },
    }),
  ];
}

export function outOfCashNow(input: CheckInput, rows: Rows): Finding[] {
  const cash = rows.value('available_cash', AS_OF);
  if (cash === null || cash > 0 || !input.lastGoodRun) return [];
  return [
    finding('out_of_cash_now', 'company', {
      title: "You're out of cash",
      message: `Your bank balance is ${money(cash)} on ${dateName(input.lastGoodRun.asOf)}: you're out of cash.`,
      fix: "If that's wrong, a bank account may be missing or not marked as one: check your bank accounts in QuickBooks and confirm any account we ask about.",
      view: { kind: 'page', page: 'cash' },
    }),
  ];
}

// ----- Medium -------------------------------------------------------------------------------------

export function possibleDuplicate(input: CheckInput, rows: Rows): Finding[] {
  return rows.withPrefix('possible_duplicate:', AS_OF).flatMap((r) => {
    const laterId = keyOf(r.metric);
    const d = input.details.duplicates[laterId];
    if (!d || r.value === null) return [];
    const amount = money(r.value);
    const days = daysBetween(d.earlierDate, d.laterDate);
    const when = `${days} days apart (${dateName(d.earlierDate)} and ${dateName(d.laterDate)})`;
    const message =
      d.direction === 'out'
        ? `Two payments to ${d.party} of ${amount}, ${when}. If one is a mistake, your spending is ${amount} too high.`
        : `Two payments from ${d.party} of ${amount}, ${when}. If one is a mistake, your cash coming in is ${amount} too high.`;
    return [
      finding('possible_duplicate', `${d.earlierTxnId}|${laterId}`, {
        title: 'Possible duplicate payment',
        message,
        fix: 'Look at both in QuickBooks. If one is a duplicate, delete or void it there. If both are real, dismiss this with a reason.',
        view: { kind: 'records', metric: r.metric, period: AS_OF, scenario: '' },
      }),
    ];
  });
}

export function possibleDoubleRefund(input: CheckInput, rows: Rows): Finding[] {
  return rows.withPrefix('possible_double_refund:', AS_OF).flatMap((r) => {
    const refundId = keyOf(r.metric);
    const d = input.details.doubleRefunds[refundId];
    if (!d || r.value === null) return [];
    const amount = money(r.value);
    return [
      finding('possible_double_refund', refundId, {
        title: 'Possible double refund',
        message: `Stripe refunded ${amount} on ${dateName(d.refundDate)}, and ${amount} also left ${d.bankAccount} on ${dateName(d.paymentDate)}. Stripe already takes refunds out of your payouts, so this may be the same refund paid twice. If so, your cash is ${amount} lower than it should be.`,
        fix: "Check the bank payment in QuickBooks. If it repeats the refund, ask the customer for it back. If it's a different payment, dismiss this with a reason.",
        view: { kind: 'records', metric: r.metric, period: AS_OF, scenario: '' },
      }),
    ];
  });
}

/** By the engine's saved reason (`revenue_check_reason:<reason>`, rules.md §12). */
const REASON_TEXT: Record<string, string> = {
  'annual plan':
    'An annual plan was invoiced that month. QuickBooks books the whole year at once; MRR spreads it over 12 months.',
  'one-off charges':
    'One-off charges were invoiced that month. QuickBooks counts them as revenue; MRR leaves them out.',
  timing:
    "No annual plan or one-off charge explains it. Usually income was booked in a different month from the invoice, or some revenue doesn't come through Stripe.",
};

export function revenueGap(input: CheckInput, rows: Rows): Finding[] {
  const month = input.latestCompleteMonth;
  if (month === null || rows.value('revenue_check_warn', month) !== 1) return [];
  const income = rows.value('income', month);
  const mrr = rows.value('mrr', month);
  const gap = rows.value('revenue_check_gap', month);
  if (income === null || mrr === null || gap === null) return [];
  const reasonRow = rows.withPrefix('revenue_check_reason:', month)[0];
  const reason = reasonRow ? keyOf(reasonRow.metric) : 'timing';
  return [
    finding('revenue_gap', month, {
      title: `Stripe and QuickBooks revenue differ in ${monthName(month)}`,
      message: `In ${monthName(month)}, QuickBooks shows ${money(income)} of revenue and Stripe shows ${money(mrr)} of MRR: ${money(gap)} apart. ${REASON_TEXT[reason] ?? REASON_TEXT.timing}`,
      fix:
        reason === 'timing'
          ? "Check that month's income in QuickBooks against its invoices in Stripe."
          : 'Nothing is wrong; dismiss this with that reason.',
      view: reasonRow
        ? { kind: 'records', metric: reasonRow.metric, period: month, scenario: '' }
        : { kind: 'records', metric: 'income', period: month, scenario: '' },
    }),
  ];
}

export function growthCapped(_input: CheckInput, rows: Rows): Finding[] {
  const kinds = [
    {
      kind: 'revenue',
      capped: 'forecast_revenue_capped',
      used: 'forecast_revenue_rate_used',
      raw: 'growth_revenue_raw',
      word: 'revenue',
    },
    {
      kind: 'cost',
      capped: 'forecast_cost_capped',
      used: 'forecast_cost_rate_used',
      raw: 'growth_cost_raw',
      word: 'costs',
    },
  ] as const;
  return kinds.flatMap((k) => {
    // Base only (checks.md, choice 3); the first month it is capped gives the cap it was held at.
    const first = rows.all
      .filter((r) => r.metric === k.capped && r.scenario === 'base' && r.value === 1)
      .map((r) => r.period)
      .sort()[0];
    if (!first) return [];
    const raw = rows.value(k.raw, AS_OF, 'base');
    const cap = rows.value(k.used, first, 'base');
    if (raw === null || cap === null) return [];
    const moved = raw < 0 ? 'fell' : 'grew';
    // What Base's rate averages (ADR-0111); a run saved before that rule averaged the whole history.
    const changes = rows.value('growth_base_changes', AS_OF);
    const history = rows.value('history_months', AS_OF);
    const over =
      changes === null || (changes < 12 && history === null)
        ? 'over your history'
        : changes >= 12
          ? 'over the last 12 months'
          : `over your ${history} months of history`;
    return [
      finding('growth_capped', k.kind, {
        title: `Your ${k.word} growth is capped in the forecast`,
        message: `Your ${k.word} ${moved} ${percentFromPpm(Math.abs(raw))} a month on average ${over}. The forecast holds it at ${percentFromPpm(Math.abs(cap))} a month, the most we allow either way, so it stays realistic.`,
        fix: 'Nothing is broken. If one unusual month made growth look high, check it in QuickBooks; otherwise dismiss this.',
        view: { kind: 'page', page: 'forecast' },
      }),
    ];
  });
}

export function bankAccountToConfirm(input: CheckInput): Finding[] {
  return input.accountsToConfirm.map((a) =>
    finding('bank_account_to_confirm', a.id, {
      title: `Is ${a.name} a bank account?`,
      message: `Is ${a.name} a bank account? We count only bank accounts as cash, so your answer changes your cash and runway.`,
      fix: "Answer yes or no. It's the one correction you can make to your data.",
      view: { kind: 'page', page: 'cash' },
    }),
  );
}

export function nonUsdLeftOut(input: CheckInput, rows: Rows): Finding[] {
  const books = rows.value('non_usd_ledger_lines', AS_OF) ?? 0;
  const stripe = rows.value('non_usd_stripe_invoices', AS_OF) ?? 0;
  if (books <= 0 && stripe <= 0) return [];
  // Two saved counts, named apart: the message never adds them up (rule 6).
  const parts = [
    ...(books > 0 ? [`${books} ${books === 1 ? 'line' : 'lines'} in QuickBooks`] : []),
    ...(stripe > 0 ? [`${stripe} Stripe ${stripe === 1 ? 'invoice' : 'invoices'}`] : []),
  ];
  const currencies = input.details.nonUsdCurrencies.length
    ? ` in ${input.details.nonUsdCurrencies.join(', ')}`
    : ' not in US dollars';
  return [
    finding('non_usd_left_out', 'company', {
      title: 'Records not in US dollars are left out',
      message: `${parts.join(' and ')}${currencies} are left out of your numbers. StratiqAI works in US dollars only for now.`,
      fix: 'Nothing to do now. If they matter, record them in US dollars in QuickBooks or Stripe.',
      view: {
        kind: 'records',
        metric: books > 0 ? 'non_usd_ledger_lines' : 'non_usd_stripe_invoices',
        period: AS_OF,
        scenario: '',
      },
    }),
  ];
}

/** Sorting saved rows to name the three largest customers is a lookup, not a calculation. */
export function customerConcentration(_input: CheckInput, rows: Rows): Finding[] {
  // The newest MRR snapshot: the month under way when there is one (checks.md: "on the as-of date").
  const month = latestPeriodOf(rows, 'top3_concentration');
  if (month === null) return [];
  const share = rows.value('top3_concentration', month);
  if (share === null || share <= CONCENTRATION_BP) return [];
  const top = rows
    .withPrefix('mrr_by_customer:', month)
    .filter((r) => r.value !== null)
    .sort((a, b) => b.value! - a.value! || (a.metric < b.metric ? -1 : 1))
    .slice(0, 3)
    .map((r) => r.label || 'A customer');
  const names = top.length === 3 ? `${top[0]}, ${top[1]} and ${top[2]}` : top.join(' and ');
  return [
    finding('customer_concentration', 'company', {
      title: 'A few customers bring in most of your MRR',
      message: `${names} bring in ${percentFromBp(share)} of your MRR. Losing one of them would hit hard.`,
      fix: "Nothing is broken; it's a risk to watch. Dismiss it with a reason if you know about it.",
      view: { kind: 'page', page: 'revenue' },
    }),
  ];
}

/** The newest month a metric is saved for (MRR's newest snapshot may be the month under way). */
function latestPeriodOf(rows: Rows, metric: string): string | null {
  const months = rows.all
    .filter((r) => r.metric === metric && r.period !== AS_OF)
    .map((r) => r.period)
    .sort();
  return months.length ? months[months.length - 1]! : null;
}

// ----- Low ----------------------------------------------------------------------------------------

export function uncategorisedShare(input: CheckInput, rows: Rows): Finding[] {
  const month = input.latestCompleteMonth;
  if (month === null || rows.value('uncategorised_flag', month) !== 1) return [];
  const share = rows.value('uncategorised_share', month);
  if (share === null) return [];
  return [
    finding('uncategorised_share', month, {
      title: `Uncategorised transactions in ${monthName(month)}`,
      message: `${percentFromBp(share)} of the transactions in ${monthName(month)} are uncategorised in QuickBooks. They still count in your totals, but spending by category is less accurate.`,
      fix: 'Give them categories in QuickBooks.',
      view: { kind: 'records', metric: 'uncategorised_share', period: month, scenario: '' },
    }),
  ];
}

export function setupEntry(input: CheckInput, rows: Rows): Finding[] {
  if ((rows.value('opening_balance_entries', AS_OF) ?? 0) <= 0) return [];
  const date = input.details.firstSetupEntryDate;
  return [
    finding('setup_entry', 'company', {
      title: 'Your books start with a setup entry',
      message: date
        ? `Your books start with an opening-balance entry on ${dateName(date)}. It sets starting balances and counts as nothing else: not revenue, not spending.`
        : 'Your books start with an opening-balance entry. It sets starting balances and counts as nothing else: not revenue, not spending.',
      fix: "Nothing to do. It's here so the number never surprises you.",
      view: { kind: 'records', metric: 'opening_balance_entries', period: AS_OF, scenario: '' },
    }),
  ];
}

export function testModeIgnored(input: CheckInput, rows: Rows): Finding[] {
  if (input.isTestCompany) return [];
  const count = rows.value('test_mode_records', AS_OF);
  if (count === null || count <= 0) return [];
  return [
    finding('test_mode_ignored', 'company', {
      title: 'Stripe test-mode records are left out',
      message: `${count} Stripe test-mode ${count === 1 ? 'record is' : 'records are'} left out of your numbers.`,
      fix: 'Nothing to do.',
      view: { kind: 'records', metric: 'test_mode_records', period: AS_OF, scenario: '' },
    }),
  ];
}

// ----- Good news ----------------------------------------------------------------------------------

const GOOD_NEWS_KINDS = ['plan_growing', 'cost_falling', 'annual_cash_forward'] as const;

/**
 * At most one good-news item: the biggest dollar move among the run's good-news facts (Arnav, 3 Dec
 * 2026: "The biggest one"), counting a plan or cost only when it moved by at least 10% against the month
 * before ("Only 10% or more"; a plan new this month has no month before, so it counts). A year paid
 * upfront always counts. Ties: the kinds' order above, then the ID.
 */
export function goodNews(_input: CheckInput, rows: Rows): Finding[] {
  const candidates = GOOD_NEWS_KINDS.flatMap((kind, order) =>
    rows
      .withPrefix(`good_news_${kind}:`)
      .filter((r) => r.value !== null && r.value > 0)
      .filter((r) => {
        if (kind === 'annual_cash_forward') return true;
        const bp = rows.get(`good_news_${kind}_bp:${keyOf(r.metric)}`, r.period);
        return !bp || bp.value === null || bp.value >= GOOD_NEWS_MIN_BP;
      })
      .map((r) => ({ kind, order, row: r })),
  ).sort(
    (a, b) => b.row.value! - a.row.value! || a.order - b.order || (a.row.metric < b.row.metric ? -1 : 1),
  );
  const best = candidates[0];
  if (!best) return [];
  const { kind, row } = best;
  const name = row.label || (kind === 'cost_falling' ? 'A vendor' : 'A customer');
  const month = monthName(row.period);
  const amount = money(row.value!);
  const inFlight = kind === 'plan_growing' && rows.value('insight_revenue_in_flight', row.period) === 1;
  const message =
    kind === 'plan_growing'
      ? inFlight
        ? `${name} has grown ${amount} of MRR so far in ${month}.`
        : `${name} grew ${amount} of MRR in ${month}.`
      : kind === 'cost_falling'
        ? `Spending with ${name} fell ${amount} in ${month}.`
        : `${name}'s annual plan brought ${amount} of cash forward in ${month}.`;
  return [
    finding('good_news', `${kind}:${keyOf(row.metric)}:${row.period}`, {
      title: 'Good news',
      message,
      fix: "Nothing: it's good news.",
      view: { kind: 'records', metric: row.metric, period: row.period, scenario: '' },
    }),
  ];
}
