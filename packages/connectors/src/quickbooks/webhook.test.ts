import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseIntuitWebhook, realmsToSync, signIntuitPayload, verifyIntuitWebhookSignature } from './webhook';

const token = 'verifier-token-for-tests';
// The shape of Intuit's documented webhook payload.
const body = JSON.stringify({
  eventNotifications: [
    {
      realmId: '1185883450',
      dataChangeEvent: {
        entities: [
          { name: 'Customer', id: '1', operation: 'Create', lastUpdated: '2026-11-19T14:42:19-0700' },
          { name: 'Invoice', id: '130', operation: 'Delete', lastUpdated: '2026-11-19T14:45:00-0700' },
        ],
      },
    },
    {
      realmId: '4620816365',
      dataChangeEvent: { entities: [{ name: 'Bill', id: '7', operation: 'Update' }] },
    },
  ],
});

describe('Intuit webhook verifier', () => {
  it('accepts the HMAC-SHA256 of the raw payload, base64-encoded', () => {
    const signature = createHmac('sha256', token).update(body).digest('base64');
    expect(signIntuitPayload(token, body)).toBe(signature);
    expect(verifyIntuitWebhookSignature(token, body, signature)).toEqual({ ok: true });
    expect(verifyIntuitWebhookSignature(token, body, ` ${signature} `)).toEqual({ ok: true });
  });

  it('refuses a changed body, a wrong token, a wrong encoding and a missing header or token', () => {
    const signature = signIntuitPayload(token, body);
    expect(verifyIntuitWebhookSignature(token, `${body} `, signature)).toEqual({
      ok: false,
      reason: 'signature does not match',
    });
    expect(verifyIntuitWebhookSignature('another-token', body, signature).ok).toBe(false);
    const hex = createHmac('sha256', token).update(body).digest('hex');
    expect(verifyIntuitWebhookSignature(token, body, hex).ok).toBe(false);
    expect(verifyIntuitWebhookSignature(token, body, 'AAAA').ok).toBe(false);
    expect(verifyIntuitWebhookSignature(token, body, null)).toEqual({
      ok: false,
      reason: 'missing intuit-signature header',
    });
    expect(verifyIntuitWebhookSignature(undefined, body, signature).ok).toBe(false);
    expect(verifyIntuitWebhookSignature('', body, signIntuitPayload('', body)).ok).toBe(false);
  });
});

describe('Intuit webhook payload', () => {
  it('lists each change and the companies to sync', () => {
    const changes = parseIntuitWebhook(body);
    expect(changes).toEqual([
      {
        realmId: '1185883450',
        entity: 'Customer',
        id: '1',
        operation: 'Create',
        lastUpdated: '2026-11-19T14:42:19-0700',
      },
      {
        realmId: '1185883450',
        entity: 'Invoice',
        id: '130',
        operation: 'Delete',
        lastUpdated: '2026-11-19T14:45:00-0700',
      },
      { realmId: '4620816365', entity: 'Bill', id: '7', operation: 'Update', lastUpdated: null },
    ]);
    expect(realmsToSync(changes)).toEqual(['1185883450', '4620816365']);
  });

  it('gives an empty list for anything it does not recognise', () => {
    expect(parseIntuitWebhook('not json')).toEqual([]);
    expect(parseIntuitWebhook('{}')).toEqual([]);
    expect(
      parseIntuitWebhook('{"eventNotifications":[{"dataChangeEvent":{"entities":[{"name":"X"}]}}]}'),
    ).toEqual([]);
  });

  it('reads the CloudEvents format: an array of events, possibly for several companies (ST5)', () => {
    const body = JSON.stringify([
      {
        specversion: '1.0',
        id: 'evt-1',
        source: 'intuit.dsnBgbseACLLRZNxo2dfc4evmEJdxde58A6Aw',
        type: 'qbo.salesreceipt.updated.v1',
        datacontenttype: 'application/json',
        time: '2026-11-19T09:15:00.000000000Z',
        intuitentityid: '1234',
        intuitaccountid: '310687',
        data: {},
      },
      {
        specversion: '1.0',
        id: 'evt-2',
        source: 'intuit.x',
        type: 'qbo.invoice.void.v1',
        time: '2026-11-19T09:16:00Z',
        intuitentityid: '88',
        intuitaccountid: '999',
        data: {},
      },
      { specversion: '1.0', id: 'evt-3', type: 'not-a-qbo-type', intuitentityid: '1', intuitaccountid: '1' },
    ]);
    const changes = parseIntuitWebhook(body);
    expect(changes).toEqual([
      {
        realmId: '310687',
        entity: 'SalesReceipt',
        id: '1234',
        operation: 'Update',
        lastUpdated: '2026-11-19T09:15:00.000000000Z',
      },
      { realmId: '999', entity: 'Invoice', id: '88', operation: 'Void', lastUpdated: '2026-11-19T09:16:00Z' },
    ]);
    expect(realmsToSync(changes)).toEqual(['310687', '999']);
  });
});
