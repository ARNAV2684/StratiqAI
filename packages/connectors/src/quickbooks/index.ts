/**
 * quickbooks: reading a client's QuickBooks Online company, read-only.
 * See docs/architecture/connectors.md and docs/runbooks/quickbooks.md.
 */
export const CONNECTOR = 'quickbooks' as const;

// S7.1 · one-click connect (Intuit OAuth 2.0)
export {
  buildQuickBooksAuthorizeUrl,
  handleQuickBooksCallback,
  INTUIT_ACCOUNTING_SCOPE,
  INTUIT_AUTHORIZE_URL,
  INTUIT_REVOKE_URL,
  INTUIT_TOKEN_URL,
  intuitKeysFromEnv,
  IntuitOAuthError,
  quickBooksConfigFor,
  quickBooksOAuthFromEnv,
  quickBooksOAuthSettingsFromEnv,
  refreshQuickBooksTokens,
  revokeQuickBooksToken,
} from './oauth';
export type {
  IntuitTokens,
  QuickBooksCallbackResult,
  QuickBooksEnvironment,
  QuickBooksOAuthConfig,
  QuickBooksOAuthSettings,
} from './oauth';
export {
  brokenConnectionItem,
  createQuickBooksTokenManager,
  QuickBooksConnectionBrokenError,
} from './token-manager';
export type { QuickBooksAccess, QuickBooksTokenHealth, QuickBooksTokenManager } from './token-manager';
export { disconnectQuickBooks, hashRealmId, saveQuickBooksConnection } from './connection';
export type { QuickBooksConnectionRecord, QuickBooksDisconnectOutcome } from './connection';

// S7.3.2 · Intuit webhooks
export { parseIntuitWebhook, realmsToSync, signIntuitPayload, verifyIntuitWebhookSignature } from './webhook';
export type { IntuitChangeNotification, IntuitSignatureResult } from './webhook';

// S7.2 · first load
export {
  createQuickBooksClient,
  DEFAULT_MINOR_VERSION,
  MAX_QUERY_RESULTS,
  QUICKBOOKS_API_HOSTS,
  QuickBooksApiError,
} from './client';
export type {
  QuickBooksClient,
  QuickBooksClientOptions,
  QuickBooksParams,
  QuickBooksQueryPage,
} from './client';
export { checkQuickBooksSettings, readQuickBooksSettings } from './settings';
export type { AccountingBasis, QuickBooksSettings, SettingsCheck, SettingsMismatch } from './settings';
export {
  checkLedgerArithmetic,
  GENERAL_LEDGER_COLUMNS,
  parseGeneralLedger,
  parseSummaryReport,
  readReportHeader,
} from './reports';
export type {
  LedgerAccount,
  LedgerArithmeticProblem,
  LedgerLine,
  ParsedLedger,
  ParsedSummaryReport,
  ReportHeader,
  SummaryRow,
} from './reports';
export {
  pullMonthlyReport,
  QB_CDC_JOB,
  QB_CDC_STEP,
  QB_FIRST_LOAD_JOB,
  QB_FULL_RECHECK_JOB,
  QB_LIST_ENTITIES,
  QB_REPORTS,
  QB_TRANSACTION_ENTITIES,
  reportObjectType,
  reportSourceId,
  runQuickBooksFirstLoad,
  storedWindow,
  withoutGeneratedTime,
} from './first-load';
export type { QuickBooksFirstLoadResult, QuickBooksLoadContext, QuickBooksReportName } from './first-load';
export {
  addMonths,
  isMonth,
  loadWindow,
  monthEnd,
  monthOf,
  monthOfMs,
  monthsBetween,
  monthStart,
  parseCents,
} from './money';
export type { Month } from './money';

// S7.3 · keep fresh
export {
  CDC_ENTITIES,
  CDC_MAX_LOOKBACK_MS,
  isFullRecheckDue,
  repullMonths,
  runQuickBooksChangeFeed,
  runQuickBooksFullRecheck,
} from './change-feed';
export type { ChangeFeedOptions, ChangeFeedResult, FullRecheckResult } from './change-feed';
export { decideRefresh, DEFAULT_REFRESH_POLICY } from '../shared/refresh-limiter';
export type { RefreshDecision, RefreshPolicy } from '../shared/refresh-limiter';
export type {
  CursorKey,
  CursorState,
  CursorStore,
  ProgressEvent,
  ProgressListener,
  RawPutResult,
  RawRecord,
  RawRecordInput,
  RawRecordKey,
  RawStore,
} from '../shared/stores';
export { InMemoryCursorStore, InMemoryRawStore } from '../shared/memory-stores';
export { fanOutProgress, progressSnapshot } from '../shared/progress';

// Shared pieces, so a caller needs only this entry point
export { createOAuthState, verifyOAuthState } from '../shared/oauth-state';
export type { OAuthStatePayload, OAuthStateResult } from '../shared/oauth-state';
export { connectionSecretRef, InMemorySecretStore, quickBooksTokenStore } from '../shared/secret-store';
export type { QuickBooksConnectionSecret, SecretStore, TokenStore } from '../shared/secret-store';
export { ACTION_ITEM_SEVERITY, actionItem } from '../shared/items';
export type { ActionItemCode, ActionItemDescriptor, ActionItemSeverity } from '../shared/items';
export { createRedactingLogger, redact, silentLogger } from '../shared/redact';
export type { ConnectorLogger } from '../shared/redact';
export type { Clock, FetchLike, FetchResponseLike, JsonObject, Sleep, Source } from '../shared/types';

// S7.4 · raw → cleaned: the qb_* rows and QuickBooks counterparties of docs/data/canonical-shapes.md
export {
  cashFlowClassOf,
  cleanQuickBooksRecords,
  emptyQbBatch,
  findLookAlikes,
  LOOK_ALIKE_DAYS,
  QB_CLEAN_TABLES,
  quickBooksCleaningItems,
} from './clean';
export type {
  CashFlowClass,
  LookAlikePair,
  QbAccountRow,
  QbCleanBatch,
  QbCleanContext,
  QbCleanProblem,
  QbCleanResult,
  QbCleanTable,
  QbCounterpartyRow,
  QbLedgerLineRow,
  QbReportRowKey,
  QbReportTotalRow,
} from './clean';

// The lock shared by workers that refresh a company's tokens (the database adapter: @stratiq/db/connectors).
export { InMemoryLock, processLock } from '../shared/lock';
export type { KeyedLock } from '../shared/lock';
export { realSleep, systemClock } from '../shared/types';

// S7.5 · the tie-out against QuickBooks' own reports
export { tieOutItems, tieOutQuickBooks } from './tie-out';
export type { TieOutCheck, TieOutResult } from './tie-out';

// S7.4.5 · Stripe payouts matched to the QuickBooks bank deposits they became.
export { DEPOSIT_DAYS_AFTER, DEPOSIT_DAYS_BEFORE, linkPayoutsToDeposits } from './payout-links';
export type { BankLineForLink, PayoutForLink, PayoutLink, PayoutLinkResult } from './payout-links';
