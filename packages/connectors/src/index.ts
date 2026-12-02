/** Reading client data: stripe-data/ (S6) and quickbooks/ (S7). Never imports @stratiq/billing. */
export const CONNECTORS_PACKAGE = '@stratiq/connectors' as const;

// What period a company's data covers, worked out after every sync (both sources).
export { dataCoverage, dayBefore, localDay } from './shared/coverage';
export type { CoverageFacts, DataCoverage, NoCoverage } from './shared/coverage';
