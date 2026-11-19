/** Pure TypeScript metric rules. No I/O of any kind. See docs/engine/README.md. */
export const ENGINE_PACKAGE = '@stratiq/engine' as const;

export * from './guard';
export { METRIC_MAP, METRIC_MAP_RULES_VERSION, type MetricMapEntry } from './metric-map.generated';
