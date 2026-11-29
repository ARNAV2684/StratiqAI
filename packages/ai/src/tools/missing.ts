import type { MissingItem } from '../facts/types';
import type { RunHeader, SyncSource } from '../run/types';
import { dateFact, numberFact } from './facts-from-run';

/**
 * "What's missing": the things the AI must say it does not know, or knows less well (rule 3).
 * Every sentence is written here by fixed rules; the model only repeats it.
 */

/** A sync older than this counts as stale: two missed nightly runs (the engine lane's ADR-0042). */
export const STALE_AFTER_HOURS = 48;

const SOURCE_LABEL: Record<SyncSource['source'], string> = { quickbooks: 'QuickBooks', stripe: 'Stripe' };

export function noRunMissing(): MissingItem {
  return {
    kind: 'no_run',
    message: 'There are no saved numbers for this company yet.',
    fix: 'Connect QuickBooks and Stripe, then wait for the first sync to finish.',
    facts: [],
  };
}

export interface MissingInput {
  run: RunHeader;
  sync: SyncSource[];
  /** The current time, injected (no clock inside the package). */
  now: Date;
  /** True when the pack holds forecast numbers, so the lower-confidence note applies. */
  forecast: boolean;
  /** The scenarios the pack's facts are about, so a capped-growth note is only given with its scenario. */
  scenarios?: ReadonlySet<string>;
}

/** Compares two ISO timestamps by their own fields; no date arithmetic on money is involved. */
function hoursBetween(fromIso: string, to: Date): number {
  return (to.getTime() - new Date(fromIso).getTime()) / 3_600_000;
}

export function whatsMissing({ run, sync, now, forecast, scenarios }: MissingInput): MissingItem[] {
  const items: MissingItem[] = [];

  for (const s of sync) {
    const name = SOURCE_LABEL[s.source];
    if (s.status === 'not_connected') {
      items.push({
        kind: 'source_not_connected',
        message: `${name} is not connected, so I can't see ${s.unlocks}.`,
        fix: `Connect ${name} in Settings, under Connections.`,
        facts: [],
      });
      continue;
    }
    const stale =
      s.status === 'stale' ||
      s.status === 'failed' ||
      (s.lastSyncedAt !== null && hoursBetween(s.lastSyncedAt, now) > STALE_AFTER_HOURS);
    if (stale && s.lastSyncedAt) {
      const synced = dateFact(run, `sync.${s.source}.last_synced_on`, s.lastSyncedAt.slice(0, 10), {
        label: `the last successful ${name} sync`,
      });
      items.push({
        kind: 'stale_sync',
        message:
          s.status === 'failed'
            ? `The last ${name} sync failed, so these numbers may be out of date.`
            : `${name} has not synced recently, so these numbers may be out of date.`,
        fix: `Press "Refresh now", or reconnect ${name} in Settings if that fails.`,
        facts: [synced],
      });
    }
  }

  if (run.flags.historyMonths !== null && run.flags.historyMonths < run.rules.averageWindowMonths) {
    items.push({
      kind: 'short_history',
      message: 'There is not much history yet, so runway and the forecast are lower confidence.',
      fix: 'Confidence improves on its own as more complete months arrive.',
      facts: [
        numberFact(run, 'history_months', 'count', run.flags.historyMonths, {
          label: 'complete months of history used',
        }),
      ],
    });
  }

  // Capped growth is about the forecast, so it is said only with forecast numbers (stabilization ST5).
  for (const cap of forecast
    ? run.flags.cappedGrowth.filter((c) => !scenarios || scenarios.has(c.scenario))
    : []) {
    const what = cap.what === 'revenue' ? 'revenue' : 'spending';
    const scenarioName = cap.scenario.charAt(0).toUpperCase() + cap.scenario.slice(1);
    const year = cap.months === 'early' ? 'first' : 'second';
    items.push({
      kind: 'capped_growth',
      message: `In the ${scenarioName} forecast, ${what} growth is faster than the forecast allows in the ${year} year, so those months use the capped rate.`,
      facts: [
        numberFact(run, `growth_${cap.what}_raw`, 'ppm', cap.rawPpm, {
          scenario: cap.scenario,
          label: `the raw monthly ${what} growth`,
        }),
        numberFact(run, `rules.growth_cap_${cap.months}`, 'ppm', cap.capPpm, {
          label: `the cap on monthly growth in the ${year} year`,
        }),
      ],
    });
  }

  const { ledgerLines, stripeInvoices, currencies } = run.flags.nonUsd;
  if (ledgerLines > 0 || stripeInvoices > 0) {
    const which = currencies && currencies.length > 0 ? ` (${currencies.join(', ')})` : '';
    items.push({
      kind: 'non_usd_left_out',
      message: `Some records are not in US dollars${which}. They are stored but left out of every total.`,
      facts: [
        ...(ledgerLines > 0
          ? [
              numberFact(run, 'non_usd_ledger_lines', 'count', ledgerLines, {
                label: 'QuickBooks lines not in US dollars',
              }),
            ]
          : []),
        ...(stripeInvoices > 0
          ? [
              numberFact(run, 'non_usd_stripe_invoices', 'count', stripeInvoices, {
                label: 'Stripe invoices not in US dollars',
              }),
            ]
          : []),
      ],
    });
  }

  if (forecast) {
    items.push({
      kind: 'lower_confidence_months',
      message: 'The second year of the forecast is lower confidence than the first.',
      facts: [
        numberFact(run, 'rules.lower_confidence_from_month', 'count', run.rules.lowerConfidenceFromMonth, {
          label: 'the first lower-confidence month',
        }),
        numberFact(run, 'rules.forecast_horizon_months', 'count', run.rules.forecastHorizonMonths, {
          label: 'how many months the forecast covers',
        }),
      ],
    });
  }

  return items;
}
