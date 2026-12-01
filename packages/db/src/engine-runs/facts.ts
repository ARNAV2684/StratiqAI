/**
 * S9 piece G (S9.6.3, S9.6.7) · The engine's saved insight and AI-and-cloud rows (S8.8.4, S8.8.6; rules §15,
 * §17), read into the shapes the dashboard shows. A lookup only: every figure is a saved row's value, copied
 * as it is (rule 6). Nothing here adds, subtracts or ranks; the movers keep the rank the engine saved.
 *
 * The shapes match `@stratiq/mock-run`'s `InsightFact` and `VendorSpendFact`, so the screens read a real run's
 * facts exactly as they read the practice run's.
 */
import type { SavedResult } from './read';

export interface SavedMover {
  name: string;
  kind: 'vendor' | 'customer' | 'category';
  current: number;
  previous: number;
  change: number;
  change_bp: number | null;
}

export interface SavedInsight {
  area: 'spending' | 'revenue';
  period: string;
  previous_period: string;
  total: number;
  previous_total: number;
  change: number;
  change_bp: number | null;
  movers: SavedMover[];
  in_flight: boolean;
}

export interface SavedVendorSpend {
  vendor: string;
  group: 'ai' | 'cloud';
  months: string[];
  amounts: number[];
}

const AREAS = ['spending', 'revenue'] as const;

function one(rows: readonly SavedResult[], metric: string): SavedResult | undefined {
  return rows.find((r) => r.metric === metric && r.scenario === '');
}

/** The run's insights, spending first; an area whose total or change isn't saved is left out. */
export function insightsFrom(rows: readonly SavedResult[]): SavedInsight[] {
  const out: SavedInsight[] = [];
  for (const area of AREAS) {
    const p = `insight_${area}`;
    const total = one(rows, `${p}_total`);
    const previous = one(rows, `${p}_previous_total`);
    const change = one(rows, `${p}_change`);
    if (
      !total ||
      total.value === null ||
      !previous ||
      previous.value === null ||
      !change ||
      change.value === null
    )
      continue;
    const changeBp = one(rows, `${p}_change_bp`);
    const inFlight = one(rows, `${p}_in_flight`);
    const ranks = rows
      .filter((r) => r.metric.startsWith(`${p}_mover_rank:`) && r.value !== null)
      .sort((a, b) => (a.value ?? 0) - (b.value ?? 0));
    const movers: SavedMover[] = [];
    for (const rank of ranks) {
      const id = rank.metric.slice(`${p}_mover_rank:`.length);
      const m = (suffix: string) => one(rows, `${p}_mover${suffix}:${id}`);
      const moved = m('');
      const before = m('_previous');
      const now = m('_current');
      if (!moved || moved.value === null || !before || before.value === null || !now || now.value === null)
        continue;
      movers.push({
        name: rank.label || moved.label,
        kind: area === 'spending' ? 'vendor' : 'customer',
        current: now.value,
        previous: before.value,
        change: moved.value,
        change_bp: m('_bp')?.value ?? null,
      });
    }
    out.push({
      area,
      period: total.period,
      previous_period: previous.period,
      total: total.value,
      previous_total: previous.value,
      change: change.value,
      change_bp: changeBp?.value ?? null,
      movers,
      in_flight: inFlight?.value === 1,
    });
  }
  return out;
}

/** One line per AI or cloud vendor, with its saved months oldest first; AI vendors first, then cloud. */
export function aiCloudSpendFrom(rows: readonly SavedResult[]): SavedVendorSpend[] {
  const lines = new Map<string, SavedVendorSpend & { rows: SavedResult[] }>();
  for (const row of rows) {
    const group = row.metric.startsWith('ai_spend:')
      ? 'ai'
      : row.metric.startsWith('cloud_spend:')
        ? 'cloud'
        : null;
    if (!group || row.value === null || row.scenario !== '') continue;
    const line = lines.get(row.metric) ?? { vendor: row.label, group, months: [], amounts: [], rows: [] };
    line.rows.push(row);
    lines.set(row.metric, line);
  }
  // Every month the engine saved a total for (rules §17: `ai_cloud_spend_total` is saved for each whole month,
  // a vendor's row only when it isn't zero), so a month with no row for a vendor reads as zero, and the line's
  // last amount is the latest month's, never an older one.
  const months = [
    ...new Set(
      rows.filter((r) => r.metric === 'ai_cloud_spend_total' && r.scenario === '').map((r) => r.period),
    ),
  ].sort();
  return [...lines.values()]
    .sort((a, b) => (a.group === b.group ? 0 : a.group === 'ai' ? -1 : 1))
    .map(({ vendor, group, rows: own }) => {
      const byMonth = new Map(own.map((x) => [x.period, x.value ?? 0]));
      const all = [...new Set([...months, ...byMonth.keys()])].sort();
      return { vendor, group, months: all, amounts: all.map((m) => byMonth.get(m) ?? 0) };
    });
}
