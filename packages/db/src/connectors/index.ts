/**
 * The connector library's storage on Postgres (S6 chunk C, ADR-0070). Server key only.
 * Import from `@stratiq/db/connectors`, never from the root, so code that has nothing to do with
 * client data (billing) never pulls the connectors in.
 */
export { SupabaseCursorStore, SupabaseEventLedger, SupabaseRawStore, VaultSecretStore } from './stores';
export { createServerDb } from '../server-client';
export {
  failRunningStripeSyncs,
  findStripeConnectionsByAccountHash,
  listConnectedStripeCompanies,
  recentStripeSyncs,
  updateStripeSyncProgress,
  finishStripeSyncRun,
  getStripeConnection,
  latestStripeSyncRun,
  markStripeConnection,
  saveStripeConnectionRow,
  startStripeSyncRun,
  writeStripeCleanRows,
} from './stripe-data';
export type { ConnectedStripeCompany, StripeSyncKind } from './stripe-data';

// S7 chunk C · QuickBooks
export {
  failRunningQuickBooksSyncs,
  findQuickBooksConnectionsByRealmHash,
  finishQuickBooksSyncRun,
  listConnectedQuickBooksCompanies,
  markQuickBooksConnection,
  setQuickBooksApprovalExpiry,
  startQuickBooksSyncRun,
  updateQuickBooksSyncProgress,
  getQuickBooksConnection,
  latestQuickBooksSyncRun,
  readPayoutLinkInputs,
  retireQuickBooksCleanRows,
  writePayoutLinks,
  recentQuickBooksSyncs,
  saveQuickBooksConnectionRow,
  SupabaseKeyedLock,
  writeQuickBooksCleanRows,
} from './quickbooks';
export type { ConnectedQuickBooksCompany, QuickBooksSyncKind } from './quickbooks';

// What period the stored data covers, after every sync (lesson E82)
export { readCoverageFacts, refreshDataCoverage, saveDataCoverage } from './coverage';
export type { CoverageRefresh } from './coverage';

// S4.2.6 · Onboarding: when each source was first read in full
export { firstReadSince } from './first-read';
