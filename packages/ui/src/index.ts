/**
 * Design system: tokens, components, charts (S2.4). PROVISIONAL until Arnav's vision session.
 *
 * Apps import components from here, never from the primitive libraries directly (ADR-0019).
 * Components receive finished values; they never calculate a metric.
 */
export const UI_PACKAGE = '@stratiq/ui' as const;

export * from './brand';
export * from './tokens';
export * from './format';
export * from './cx';
export * from './icons';
export * from './privacy';
export * from './layout';
export * from './inputs';
export * from './states';
export * from './charts';
export * from './data';
export * from './explain';
