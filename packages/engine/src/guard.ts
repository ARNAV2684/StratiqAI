/**
 * The guard: "nothing feeds a number unless it's listed" (owner's Q1, block S5.3.2).
 *
 * `docs/data/metric-map.yaml` lists, for each metric, the canonical tables and fields it may read.
 * `pnpm docs:metrics` turns that file into `metric-map.generated.ts`. Every metric reads its rows
 * through `guardRows`, which hands back rows that throw the moment an unlisted field is read.
 */
import { METRIC_MAP } from './metric-map.generated';

export class UnlistedInputError extends Error {
  constructor(
    readonly metricId: string,
    readonly table: string,
    readonly field: string | null,
  ) {
    super(
      field === null
        ? `Metric "${metricId}" may not read the table "${table}": it is not listed in docs/data/metric-map.yaml`
        : `Metric "${metricId}" may not read "${table}.${field}": it is not listed in docs/data/metric-map.yaml`,
    );
    this.name = 'UnlistedInputError';
  }
}

function allowedFields(metricId: string, table: string): ReadonlySet<string> {
  const metric = METRIC_MAP[metricId];
  if (!metric) throw new Error(`Unknown metric "${metricId}": add it to docs/data/metric-map.yaml`);
  const fields = metric.inputs[table];
  if (!fields) throw new UnlistedInputError(metricId, table, null);
  return new Set(fields);
}

/** Throws unless every field is listed for this metric and table. */
export function assertAllowedInputs(metricId: string, table: string, fields: readonly string[]): void {
  const allowed = allowedFields(metricId, table);
  for (const field of fields) if (!allowed.has(field)) throw new UnlistedInputError(metricId, table, field);
}

/**
 * Wrap rows so that reading a field the metric map does not list for this metric throws
 * `UnlistedInputError`. The rows themselves are not copied or changed.
 */
export function guardRows<T extends object>(metricId: string, table: string, rows: readonly T[]): T[] {
  const allowed = allowedFields(metricId, table);
  const handler: ProxyHandler<T> = {
    get(target, property, receiver) {
      if (typeof property === 'string' && !allowed.has(property) && property !== 'toJSON')
        throw new UnlistedInputError(metricId, table, property);
      return Reflect.get(target, property, receiver) as unknown;
    },
  };
  return rows.map((row) => new Proxy(row, handler));
}
