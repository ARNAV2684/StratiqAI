/** StratiqAI's own billing. Never imports @stratiq/connectors. */
export const BILLING_PACKAGE = '@stratiq/billing' as const;
export { verifyBillingSignature, signBillingPayload } from './webhook-signature';
