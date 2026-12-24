/**
 * S8.7.2 · Where a number comes from. A number read from the books carries its cleaned rows (`sources`).
 * A number worked out from other numbers names them here, its parents, which lead on to their rows
 * (Arnav, 29 Nov 2026: "Through their parent numbers"). The metric map's `derived_from` says which
 * metrics; this says which results, month by month. Pure, like the rest of the engine: the drill-down
 * (outside the engine) asks it, then reads the parents from the saved run.
 */
import { TRACK_RECORD_HORIZON } from './facts';
import { FORECAST_MONTHS, GROWTH_WINDOWS, MIN_FORECAST_MONTHS, type GrowthWindow } from './forecast';
import { addMonths } from './months';
import { AS_OF } from './result-rows';
import type { IsoMonth } from './types';

export interface ResultKey {
  metric: string;
  period: string;
  scenario: string;
}

/** The run's months: the complete ones, oldest first, and the month under way (if any). */
export interface RunMonths {
  complete: readonly IsoMonth[];
  current: IsoMonth | null;
}

const P_AND_L = ['income', 'cogs', 'expenses', 'other_income', 'other_expenses'];
/** Worked out from one month's MRR snapshot and the one before it (rules.md section 6). */
const MOVEMENTS = [
  'new_mrr',
  'expansion_mrr',
  'contraction_mrr',
  'churned_mrr',
  'mrr_churn_rate',
  'customer_churn_rate',
];
/** Worked out from one month's MRR snapshot alone. */
const SNAPSHOT = [
  'arr',
  'active_customers',
  'top_customer_concentration',
  'top3_concentration',
  'top5_concentration',
];
/** Worked out from the forecast's ending cash or net burn, month by month (rules.md section 11). */
const OUTCOMES = [
  'projected_runway_month',
  'projected_runway_months_from_now',
  'lowest_projected_balance',
  'lowest_projected_balance_month',
];

/** The numbers this result is worked out from, in the same run. Empty for a number read straight from rows. */
export function resultParents(result: ResultKey, months: RunMonths): ResultKey[] {
  const { metric, period, scenario } = result;
  const base = metric.replace(/:.*$/, '');
  const at = (m: string, p: string, s = '') => ({ metric: m, period: p, scenario: s });
  const complete = months.complete;
  const latest = (n: number) => complete.slice(Math.max(0, complete.length - n));
  const last = complete.at(-1) ?? null;
  // The month MRR is read on the as-of date: the month under way, or the last complete one.
  const asOfMonth = months.current ?? last;
  const windowMonths = (w: GrowthWindow) =>
    w === '3m' ? latest(3) : w === '6m' ? latest(6) : w === 'last12' ? latest(13) : [...complete];
  const forecastMonths =
    last === null ? [] : Array.from({ length: FORECAST_MONTHS }, (_, i) => addMonths(last, i + 1));
  const previousForecast = (p: string) => (forecastMonths.indexOf(p) > 0 ? addMonths(p, -1) : null);

  if (metric === 'net_income') return P_AND_L.map((m) => at(m, period));
  if (SNAPSHOT.includes(metric)) return [at('mrr', period)];
  if (MOVEMENTS.includes(metric)) {
    // The month before; for the month under way, the last complete month.
    const before = period === months.current ? last : complete[complete.indexOf(period) - 1];
    return before ? [at('mrr', period), at('mrr', before)] : [at('mrr', period)];
  }
  if (
    metric === 'revenue_check_gap' ||
    metric === 'revenue_check_warn' ||
    metric === 'revenue_check_reason:timing'
  )
    return [at('income', period), at('mrr', period)];
  if (metric === 'stripe_mrr_gap')
    return asOfMonth ? [at('stripe_style_mrr', AS_OF), at('mrr', asOfMonth)] : [];

  // S8.8.4 · An insight's totals are Gross Burn (spending) or MRR (revenue) in its month and the month before.
  const insightTotal = /^insight_(spending|revenue)_(total|previous_total|change|change_bp|in_flight)$/.exec(
    metric,
  );
  if (insightTotal) {
    const figure = insightTotal[1] === 'spending' ? 'gross_burn' : 'mrr';
    const part = insightTotal[2];
    return part === 'change' || part === 'change_bp'
      ? [at(figure, period), at(figure, addMonths(period, -1))]
      : [at(figure, period)];
  }

  // S8.8.1 · A past call is Base replayed from the months up to it and its month-end cash.
  if (metric === 'track_record_projected_cash')
    return [
      at('cash_month_end', period),
      ...complete
        .filter((m) => m <= period)
        .flatMap((m) => ['income', 'gross_burn', 'cash_revenue', 'cash_burn'].map((f) => at(f, m))),
    ];
  if (metric === 'track_record_actual_cash')
    return [at('cash_month_end', addMonths(period, TRACK_RECORD_HORIZON))];
  if (metric === 'track_record_hit')
    return [at('track_record_projected_cash', period), at('track_record_actual_cash', period)];
  // A call needs a forecast as of its month: 6 complete months up to it (ADR-0101).
  if (metric === 'track_record_calls' || metric === 'track_record_hits')
    return complete
      .slice(MIN_FORECAST_MONTHS - 1, Math.max(0, complete.length - TRACK_RECORD_HORIZON))
      .map((m) => at('track_record_hit', m));

  // S10 E0 · MRR growth is a complete month against the complete month before (never the month under way).
  if (metric === 'mrr_growth') {
    const before = complete[complete.indexOf(period) - 1];
    return before ? [at('mrr', period), at('mrr', before)] : [at('mrr', period)];
  }
  // S10 E0 · the danger line is three months of the average; a month's confidence flag comes from how many
  // months of history there are (and its place in the forecast, which is the calendar).
  if (metric === 'runway_danger_cash') return [at('current_runway_average_net_cash_burn', AS_OF)];
  if (metric === 'forecast_lower_confidence') return [at('history_months', AS_OF)];
  // ADR-0101 · whether there is a forecast at all comes from how many complete months there are.
  if (base === 'forecast_status') return [at('history_months', AS_OF)];
  if (metric === 'growth_base_changes') return [at('history_months', AS_OF)];

  if (metric === 'current_runway_average_net_cash_burn') return latest(6).map((m) => at('net_cash_burn', m));
  if (metric === 'current_runway_months')
    return [at('available_cash', AS_OF), at('current_runway_average_net_cash_burn', AS_OF)];
  if (base === 'growth_revenue_window' || base === 'growth_cost_window') {
    const w = metric.slice(base.length + 1) as GrowthWindow;
    return windowMonths(w).map((m) => at(base === 'growth_revenue_window' ? 'income' : 'gross_burn', m));
  }
  // ADR-0101 D2 · the starting values are the last complete month's.
  if (metric === 'forecast_start_cash_revenue') return latest(1).map((m) => at('cash_revenue', m));
  // Named facts (rules.md 21) · the yearly customer totals cover the latest 12 complete months' money in.
  if (metric === 'cash_revenue_12m_months') return latest(12).map((m) => at('cash_revenue', m));
  if (metric === 'forecast_start_cash_burn') return latest(1).map((m) => at('cash_burn', m));
  if (metric === 'financing_in_baseline') return latest(1).map((m) => at('financing_outflows', m));
  // A what-if's rates and hire cost are the founder's own inputs (or Base's rates, by their choice): nothing in
  // the books is behind them (S10 chunk C).
  if (scenario === 'custom' && (metric === 'growth_revenue_raw' || metric === 'growth_cost_raw')) return [];
  if (metric === 'forecast_hire_cost') return [];
  // Worst and Best (polish item 15): a single month's change in the last 6 complete months, each against the
  // month before, so the 7 latest months' figures; or Base's windows when Base's rate was taken.
  if (base === 'growth_revenue_month' || base === 'growth_revenue_bound')
    return latest(7).map((m) => at('income', m));
  if (base === 'growth_cost_month' || base === 'growth_cost_bound')
    return latest(7).map((m) => at('gross_burn', m));
  // ADR-0101 · a scenario's over-cap flag is made from its own raw rate.
  if (metric === 'growth_revenue_over_cap') return [at('growth_revenue_raw', AS_OF, scenario)];
  if (metric === 'growth_cost_over_cap') return [at('growth_cost_raw', AS_OF, scenario)];
  const bounded = scenario === 'best' || scenario === 'worst';
  if (metric === 'growth_revenue_raw')
    return [
      ...GROWTH_WINDOWS.map((w) => at(`growth_revenue_window:${w}`, AS_OF)),
      ...(bounded ? [at('growth_revenue_month', AS_OF, scenario)] : []),
    ];
  if (metric === 'growth_cost_raw')
    return [
      ...GROWTH_WINDOWS.map((w) => at(`growth_cost_window:${w}`, AS_OF)),
      ...(bounded ? [at('growth_cost_month', AS_OF, scenario)] : []),
    ];

  // The roll-forward: each month from the month before (or the starting values), at the rate it used.
  const before = previousForecast(period);
  if (metric === 'forecast_cash_revenue')
    return [
      before ? at('forecast_cash_revenue', before, scenario) : at('forecast_start_cash_revenue', AS_OF),
      at('forecast_revenue_rate_used', period, scenario),
    ];
  if (metric === 'forecast_cash_burn')
    return [
      before ? at('forecast_cash_burn', before, scenario) : at('forecast_start_cash_burn', AS_OF),
      at('forecast_cost_rate_used', period, scenario),
    ];
  if (metric === 'forecast_revenue_rate_used' || metric === 'forecast_revenue_capped')
    return [at('growth_revenue_raw', AS_OF, scenario)];
  if (metric === 'forecast_cost_rate_used' || metric === 'forecast_cost_capped')
    return [at('growth_cost_raw', AS_OF, scenario)];
  if (metric === 'forecast_net_burn')
    return [
      at('forecast_cash_revenue', period, scenario),
      at('forecast_cash_burn', period, scenario),
      // The what-if line adds its hires on top of the costs (rules.md section 19).
      ...(scenario === 'custom' ? [at('forecast_hire_cost', period, scenario)] : []),
    ];
  if (metric === 'forecast_ending_cash')
    return [
      before ? at('forecast_ending_cash', before, scenario) : at('available_cash', AS_OF),
      at('forecast_net_burn', period, scenario),
    ];
  if (base === 'projected_runway_status' || OUTCOMES.includes(metric))
    return [
      at('available_cash', AS_OF),
      ...forecastMonths.map((m) => at('forecast_ending_cash', m, scenario)),
    ];
  if (metric === 'cash_flow_positive_month')
    return forecastMonths.map((m) => at('forecast_net_burn', m, scenario));
  return [];
}
