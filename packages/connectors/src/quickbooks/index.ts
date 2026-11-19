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
  IntuitOAuthError,
  quickBooksOAuthFromEnv,
  refreshQuickBooksTokens,
  revokeQuickBooksToken,
} from './oauth';
export type {
  IntuitTokens,
  QuickBooksCallbackResult,
  QuickBooksEnvironment,
  QuickBooksOAuthConfig,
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
