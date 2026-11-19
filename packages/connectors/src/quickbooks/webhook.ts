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
 * Read the notifications out of a verified webhook body. The caller looks up the company by the
 * hash of `realmId` and queues a targeted sync (the change feed) for it. Unknown shapes give an
 * empty list; a webhook is only ever a hint, and the nightly run catches anything it misses.
 */
export function parseIntuitWebhook(rawBody: string): IntuitChangeNotification[] {
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return [];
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
