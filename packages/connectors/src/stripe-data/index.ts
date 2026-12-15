/**
 * stripe-data: reading a client's own Stripe account, read-only. Never the billing Stripe (ADR-0008).
 * See docs/architecture/connectors.md.
 */
export const CONNECTOR = 'stripe-data' as const;
export { verifyStripeDataSignature, signStripeDataPayload } from './webhook-signature';
export type { SignatureResult } from './webhook-signature';

// S6.1 · one-click connect
export type { StripeCredentials } from './credentials';
export { apiKeyOf, assertTestModeCredentials, authHeaders } from './credentials';
export {
  buildStripeAuthorizeUrl,
  handleStripeCallback,
  stripeConnectFromEnv,
  STRIPE_CONNECT_AUTHORIZE_URL,
  STRIPE_CONNECT_DEAUTHORIZE_URL,
  STRIPE_CONNECT_SCOPE,
  STRIPE_CONNECT_TOKEN_URL,
} from './connect-oauth';
export type { StripeCallbackResult, StripeConnectConfig } from './connect-oauth';
// One-click through the StratiqAI Stripe App (ADR-0103)
export {
  buildStripeAppAuthorizeUrl,
  freshStripeAppAccess,
  handleStripeAppCallback,
  refreshStripeAppTokens,
  stripeAppFromEnv,
  StripeAppConnectionBrokenError,
  StripeAppOAuthError,
  STRIPE_APP_AUTHORIZE_PREFIX,
  STRIPE_APP_TOKEN_URL,
} from './app-oauth';
export type { StripeAppCallbackResult, StripeAppConfig, StripeAppMode } from './app-oauth';
export { createOAuthState, verifyOAuthState, DEFAULT_STATE_TTL_SECONDS } from '../shared/oauth-state';
export type { OAuthStatePayload, OAuthStateResult } from '../shared/oauth-state';
export type { Clock, FetchInit, FetchLike, FetchResponseLike, Sleep } from '../shared/types';

// S6.1.2 · secrets stay in the secret store, and nothing sensitive is logged
export {
  connectionSecretRef,
  InMemorySecretStore,
  stripeTokenStore,
  tokenStore,
} from '../shared/secret-store';
export type {
  SecretStore,
  StripeAppSecret,
  StripeConnectionSecret,
  TokenStore,
} from '../shared/secret-store';
export { createRedactingLogger, redact, REDACTED, silentLogger } from '../shared/redact';
export type { ConnectorLogger, LogLevel, LogSink } from '../shared/redact';
export {
  hashStripeAccountId,
  loadStripeCredentials,
  saveStripeAppConnection,
  saveStripeConnection,
  saveStripeDirectKeyConnection,
} from './connection';
export type { StripeAppAccess, StripeConnectionRecord } from './connection';

// S6.1.3 · disconnect
export { deauthorizeStripeAccount, disconnectStripe } from './disconnect';
export type { StripeDeauthorizeResult, StripeDisconnectOutcome } from './disconnect';

// S6.2 · first load: the read-only client, the storage interfaces, the objects we read
export { createStripeDataClient, StripeApiError, STRIPE_API_BASE } from './client';
export type { StripeDataClient, StripeDataClientOptions, StripeListPage, StripeParams } from './client';
export {
  EVENT_TYPE,
  firstLoadWindowStart,
  INVOICE_LINE_TYPE,
  isStripeObjectType,
  STRIPE_OBJECTS,
} from './objects';
export type { StripeObjectSpec, StripeObjectType } from './objects';
export type {
  CursorKey,
  CursorState,
  CursorStore,
  EventLedger,
  ProgressEvent,
  ProgressListener,
  RawPutResult,
  RawRecord,
  RawRecordInput,
  RawRecordKey,
  RawStore,
} from '../shared/stores';
export { InMemoryCursorStore, InMemoryEventLedger, InMemoryRawStore } from '../shared/memory-stores';
export { contentHash, stableStringify } from '../shared/hash';
export {
  CATCH_UP_JOB,
  EVENTS_STEP,
  FIRST_LOAD_JOB,
  isStripeFirstLoadComplete,
  runStripeFirstLoad,
  storeExtraInvoiceLines,
} from './first-load';
export type { StripeFirstLoadResult, StripeLoadContext } from './first-load';
export { runStripeTestClockPass } from './test-clocks';
export type { StripeTestClockContext, StripeTestClockResult } from './test-clocks';
export { fanOutProgress, progressSnapshot } from '../shared/progress';
export type { ProgressSnapshot, StepProgress } from '../shared/progress';

// S6.3 · keep fresh: webhook events, the nightly catch-up, "Refresh now"
export { handleStripeDataEvent } from './events';
export type { StripeEventContext, StripeEventOutcome } from './events';
export { runStripeCatchUp, STRIPE_EVENT_RETENTION_SECONDS } from './catch-up';
export type { StripeCatchUpResult } from './catch-up';
export { decideRefresh, DEFAULT_REFRESH_POLICY } from '../shared/refresh-limiter';
export type { RefreshDecision, RefreshPolicy } from '../shared/refresh-limiter';
export { realSleep, systemClock } from '../shared/types';
export type { JsonObject, Source } from '../shared/types';

// S6.4 · raw → cleaned: the stripe_* rows of docs/data/canonical-shapes.md
export {
  cleanStripeObject,
  cleanStripeRecords,
  countsInSums,
  emptyStripeBatch,
  STRIPE_CLEAN_TABLES,
  stripeCleaningItems,
  utcDay,
} from './clean';
export type {
  CompanyCountingSettings,
  StripeBalanceTransactionRow,
  StripeChargeRow,
  StripeCleanBatch,
  StripeCleanContext,
  StripeCleanProblem,
  StripeCleanResult,
  StripeCleanTable,
  StripeCustomerRow,
  StripeInterval,
  StripeInvoiceLineRow,
  StripeInvoiceRow,
  StripePayoutRow,
  StripePriceRow,
  StripeProductRow,
  StripeRefundRow,
  StripeSubscriptionRow,
} from './clean';
