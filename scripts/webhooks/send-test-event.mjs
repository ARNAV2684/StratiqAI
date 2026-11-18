#!/usr/bin/env node
// Sends a locally signed fixture event to one of the two Stripe webhook routes (S1.3.3).
// Nothing is sent to Stripe and nothing is registered there.
// Usage: node scripts/webhooks/send-test-event.mjs billing|stripe-data [--wrong-secret]
import { createHmac } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const env = existsSync(join(root, '.env.local'))
  ? Object.fromEntries(
      readFileSync(join(root, '.env.local'), 'utf8')
        .split(/\r?\n/)
        .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
        .filter(Boolean)
        .map((m) => [m[1], m[2]]),
    )
  : {};

const route = process.argv[2];
const routes = {
  billing: {
    secret: env.STRIPE_BILLING_WEBHOOK_SECRET,
    other: env.STRIPE_DATA_WEBHOOK_SECRET,
    event: {
      id: 'evt_local_billing_1',
      object: 'event',
      type: 'invoice.paid',
      livemode: false,
      data: { object: { id: 'in_local_1' } },
    },
  },
  'stripe-data': {
    secret: env.STRIPE_DATA_WEBHOOK_SECRET,
    other: env.STRIPE_BILLING_WEBHOOK_SECRET,
    event: {
      id: 'evt_local_data_1',
      object: 'event',
      type: 'customer.subscription.updated',
      livemode: false,
      account: 'acct_local_practice',
      data: { object: { id: 'sub_local_1' } },
    },
  },
};
if (!routes[route]) {
  console.error('Usage: node scripts/webhooks/send-test-event.mjs billing|stripe-data [--wrong-secret]');
  process.exit(1);
}
const { secret, other, event } = routes[route];
const signWith = process.argv.includes('--wrong-secret') ? other : secret;
if (!signWith) {
  console.error('Webhook secrets are missing from .env.local. Run `pnpm setup:env`.');
  process.exit(1);
}
const body = JSON.stringify(event);
const t = Math.floor(Date.now() / 1000);
const v1 = createHmac('sha256', signWith).update(`${t}.${body}`).digest('hex');
const res = await fetch(`${env.APP_URL || 'http://localhost:3000'}/api/webhooks/${route}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'stripe-signature': `t=${t},v1=${v1}` },
  body,
});
console.log(`${route}: HTTP ${res.status} ${await res.text()}`);
