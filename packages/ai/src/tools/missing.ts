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
}

/** Compares two ISO timestamps by their own fields; no date arithmetic on money is involved. */
function hoursBetween(fromIso: string, to: Date): number {
  return (to.getTime() - new Date(fromIso).getTime()) / 3_600_000;
}

export function whatsMissing({ run, sync, now, forecast }: MissingInput): MissingItem[] {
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

  if (run.flags.historyMonths < run.rules.averageWindowMonths) {
    items.push({
      kind: 'short_history',
      message: 'There is not much history yet, so runway and the forecast are lower confidence.',
      fix: 'Confidence improves on its own as more complete months arrive.',
      facts: [
        numberFact(run, 'history_months_used', 'count', run.flags.historyMonths, {
          label: 'complete months of history used',
        }),
      ],
    });
  }

  for (const cap of run.flags.cappedGrowth) {
    const what = cap.what === 'revenue' ? 'revenue' : 'spending';
    items.push({
      kind: 'capped_growth',
      message: `Your recent ${what} growth was faster than the forecast allows, so the forecast uses the capped rate.`,
      facts: [
        numberFact(run, `${cap.what}_growth_raw.${cap.months}`, 'bps', cap.rawBps, {
          label: `the raw monthly ${what} growth`,
        }),
        numberFact(run, `${cap.what}_growth_cap.${cap.months}`, 'bps', cap.capBps, {
          label: `the cap on monthly ${what} growth`,
        }),
      ],
    });
  }

  if (run.flags.nonUsd.rows > 0) {
    items.push({
      kind: 'non_usd_left_out',
      message: `Some records are not in US dollars (${run.flags.nonUsd.currencies.join(', ')}). They are stored but left out of every total.`,
      facts: [
        numberFact(run, 'non_usd_rows', 'count', run.flags.nonUsd.rows, {
          label: 'records not in US dollars',
        }),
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
        numberFact(run, 'rules.forecast_horizon_months', 'months', run.rules.forecastHorizonMonths, {
          label: 'how many months the forecast covers',
        }),
      ],
    });
  }

  return items;
}
