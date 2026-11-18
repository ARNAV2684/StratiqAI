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
export { createOAuthState, verifyOAuthState, DEFAULT_STATE_TTL_SECONDS } from '../shared/oauth-state';
export type { OAuthStatePayload, OAuthStateResult } from '../shared/oauth-state';
export type { Clock, FetchInit, FetchLike, FetchResponseLike, Sleep } from '../shared/types';
