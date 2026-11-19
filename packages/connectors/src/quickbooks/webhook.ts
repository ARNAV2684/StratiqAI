import { createHmac, timingSafeEqual } from 'node:crypto';
import { arr, isJsonObject, obj, str } from '../shared/types';

/**
 * Intuit webhooks (S7.3.2). Intuit signs the raw request body with HMAC-SHA256 using the app's
 * verifier token and sends the result, base64-encoded, in the `intuit-signature` header.
 * The check must run on the raw body, before any JSON parsing.
 */
export type IntuitSignatureResult = { ok: true } | { ok: false; reason: string };

export function signIntuitPayload(verifierToken: string, rawBody: string): string {
  return createHmac('sha256', verifierToken).update(rawBody).digest('base64');
}

export function verifyIntuitWebhookSignature(
  verifierToken: string | undefined,
  rawBody: string,
  header: string | null | undefined,
): IntuitSignatureResult {
  if (!verifierToken) return { ok: false, reason: 'the Intuit webhook verifier token is not set' };
  if (!header) return { ok: false, reason: 'missing intuit-signature header' };
  const expected = createHmac('sha256', verifierToken).update(rawBody).digest();
  const given = Buffer.from(header.trim(), 'base64');
  // Constant time: the comparison takes the same time wherever the first difference is.
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return { ok: false, reason: 'signature does not match' };
  return { ok: true };
}

/** One change Intuit told us about. It names the record; the data itself is fetched by a sync. */
export interface IntuitChangeNotification {
  realmId: string;
  /** `Invoice`, `Bill`, `Account` … */
  entity: string;
  id: string;
  /** `Create`, `Update`, `Delete`, `Merge`, `Void`, `Emailed`. */
  operation: string;
  lastUpdated: string | null;
}

/**
 * Intuit has two webhook body formats (stabilization ST5):
 *
 * - **Legacy** (`intuit-notification-schema-version: 1.0`): one object, `eventNotifications[]`, each
 *   with `realmId` and `dataChangeEvent.entities[]` of `{ name, id, operation, lastUpdated }`.
 * - **CloudEvents** (`2.0`, content type `application/cloudevents-batch+json`): a JSON **array** of
 *   events, each with `type` like `qbo.salesreceipt.updated.v1`, `intuitaccountid` (the realm),
 *   `intuitentityid` and `time`. One delivery can cover several companies.
 *
 * Intuit has moved its webhooks to CloudEvents, and an app can get either format while it switches
 * (a setting per app in the developer portal), so both are read. The signature is the same for both.
 * The CloudEvents details were checked on 19 Nov 2026 against a third-party guide (Hookdeck), because
 * Intuit's own pages wouldn't load for us. Confirm them against a real sandbox delivery in S7.
 */
const CLOUD_EVENT_OPERATIONS: Record<string, string> = {
  created: 'Create',
  updated: 'Update',
  deleted: 'Delete',
  merged: 'Merge',
  void: 'Void',
  voided: 'Void',
  emailed: 'Emailed',
};

/** Entity names as the Accounting API spells them, for the lower-case names in CloudEvents types. */
const CLOUD_EVENT_ENTITIES: Record<string, string> = {
  account: 'Account',
  bill: 'Bill',
  billpayment: 'BillPayment',
  budget: 'Budget',
  class: 'Class',
  creditmemo: 'CreditMemo',
  currency: 'Currency',
  customer: 'Customer',
  department: 'Department',
  deposit: 'Deposit',
  employee: 'Employee',
  estimate: 'Estimate',
  invoice: 'Invoice',
  item: 'Item',
  journalcode: 'JournalCode',
  journalentry: 'JournalEntry',
  payment: 'Payment',
  paymentmethod: 'PaymentMethod',
  preferences: 'Preferences',
  purchase: 'Purchase',
  purchaseorder: 'PurchaseOrder',
  refundreceipt: 'RefundReceipt',
  salesreceipt: 'SalesReceipt',
  taxagency: 'TaxAgency',
  term: 'Term',
  timeactivity: 'TimeActivity',
  transfer: 'Transfer',
  vendor: 'Vendor',
  vendorcredit: 'VendorCredit',
};

function fromCloudEvent(event: unknown): IntuitChangeNotification | null {
  const type = str(event, 'type');
  const realmId = str(event, 'intuitaccountid');
  const id = str(event, 'intuitentityid');
  const match = type ? /^qbo\.([a-z0-9]+)\.([a-z]+)\.v\d+$/.exec(type) : null;
  if (!isJsonObject(event) || !match || !realmId || !id) return null;
  const [, rawEntity, rawOperation] = match as unknown as [string, string, string];
  const entity = CLOUD_EVENT_ENTITIES[rawEntity] ?? rawEntity.charAt(0).toUpperCase() + rawEntity.slice(1);
  const operation =
    CLOUD_EVENT_OPERATIONS[rawOperation] ?? rawOperation.charAt(0).toUpperCase() + rawOperation.slice(1);
  return { realmId, entity, id, operation, lastUpdated: str(event, 'time') };
}

/**
 * Read the notifications out of a verified webhook body, in either format. The caller looks up the
 * company by the hash of `realmId` and queues a targeted sync (the change feed) for it. Unknown
 * shapes give an empty list; a webhook is only ever a hint, and the nightly run catches anything it
 * misses.
 */
export function parseIntuitWebhook(rawBody: string): IntuitChangeNotification[] {
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return [];
  }
  if (Array.isArray(body)) {
    return body.map(fromCloudEvent).filter((n): n is IntuitChangeNotification => n !== null);
  }
  const out: IntuitChangeNotification[] = [];
  for (const notification of arr(body, 'eventNotifications')) {
    const realmId = str(notification, 'realmId');
    if (!realmId) continue;
    for (const entity of arr(obj(notification, 'dataChangeEvent'), 'entities')) {
      const name = str(entity, 'name');
      const id = str(entity, 'id');
      const operation = str(entity, 'operation');
      if (!isJsonObject(entity) || !name || !id || !operation) continue;
      out.push({ realmId, entity: name, id, operation, lastUpdated: str(entity, 'lastUpdated') });
    }
  }
  return out;
}

/** The companies (by realm ID) a webhook touches, each once. */
export function realmsToSync(notifications: readonly IntuitChangeNotification[]): string[] {
  return [...new Set(notifications.map((n) => n.realmId))];
}
