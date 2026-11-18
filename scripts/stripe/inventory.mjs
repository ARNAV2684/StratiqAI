#!/usr/bin/env node
// Read-only inventory of the Stripe practice sandbox (spike S0.5.5).
// It only ever sends GET requests, refuses live keys, and never prints the key.
// Usage: node scripts/stripe/inventory.mjs [--json out.json]
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
function readEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]),
  );
}
const env = { ...readEnv(join(root, '.env.local')), ...process.env };
const key = env.STRIPE_DATA_SANDBOX_KEY;
if (!key) {
  console.error('STRIPE_DATA_SANDBOX_KEY is empty (see .env.example).');
  process.exit(1);
}
if (!/^(sk|rk)_test_/.test(key)) {
  console.error('Refusing to run: the key is not a test-mode key.');
  process.exit(1);
}

async function get(path, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`https://api.stripe.com/v1/${path}${qs ? `?${qs}` : ''}`, {
    method: 'GET', // read-only, always
    headers: { Authorization: `Bearer ${key}` },
  });
  const body = await res.json();
  if (!res.ok) return { error: body.error?.message ?? res.status };
  return body;
}
async function list(path, params = {}) {
  const all = [];
  let starting_after;
  for (let page = 0; page < 50; page++) {
    const r = await get(path, { limit: '100', ...params, ...(starting_after ? { starting_after } : {}) });
    if (r.error) return { error: r.error, data: all };
    all.push(...r.data);
    if (!r.has_more) break;
    starting_after = r.data.at(-1).id;
  }
  return { data: all };
}
const day = (ts) => (ts && Number.isFinite(ts) ? new Date(ts * 1000).toISOString().slice(0, 10) : null);
const usd = (c) => (c / 100).toFixed(2);

const out = {};
const account = await get('account');
out.account = account.error
  ? { error: account.error }
  : {
      id: account.id,
      name: account.settings?.dashboard?.display_name ?? account.business_profile?.name,
      country: account.country,
      currency: account.default_currency,
    };
const balance = await get('balance');
out.balance = balance.error
  ? { error: balance.error }
  : { available: balance.available, pending: balance.pending, livemode: balance.livemode };

const kinds = {
  customers: {},
  products: {},
  prices: {},
  subscriptions: { status: 'all' },
  invoices: {},
  charges: {},
  refunds: {},
  payouts: {},
  balance_transactions: {},
  disputes: {},
  credit_notes: {},
  coupons: {},
  'test_helpers/test_clocks': {},
  webhook_endpoints: {},
};
const data = {};
for (const [k, p] of Object.entries(kinds)) {
  const r = await list(k, p);
  data[k] = r.data;
  const created = r.data.map((o) => o.created).filter(Boolean);
  out[k] = {
    count: r.data.length,
    ...(r.error ? { error: r.error } : {}),
    first: day(Math.min(...created)) ?? undefined,
    last: day(Math.max(...created)) ?? undefined,
  };
}

// Subscriptions in detail: what the MRR is made of.
const priceById = Object.fromEntries(data.prices.map((p) => [p.id, p]));
const productById = Object.fromEntries(data.products.map((p) => [p.id, p]));
const custById = Object.fromEntries(data.customers.map((c) => [c.id, c]));
let mrr = 0;
out.subscription_detail = data.subscriptions.map((s) => {
  const items = s.items.data.map((it) => {
    const pr = it.price ?? priceById[it.price?.id];
    const perMonth =
      pr.recurring?.interval === 'year'
        ? (pr.unit_amount * it.quantity) / 12 / (pr.recurring.interval_count ?? 1)
        : pr.recurring?.interval === 'month'
          ? (pr.unit_amount * it.quantity) / (pr.recurring.interval_count ?? 1)
          : 0;
    return {
      product: productById[pr.product]?.name ?? pr.product,
      unit_amount: usd(pr.unit_amount ?? 0),
      interval: pr.recurring?.interval,
      quantity: it.quantity,
      per_month_before_discount: usd(perMonth),
      currency: pr.currency,
    };
  });
  const gross = items.reduce((a, i) => a + Number(i.per_month_before_discount) * 100, 0);
  const coupon = s.discount?.coupon ?? s.discounts?.[0]?.coupon;
  let net = gross;
  if (coupon?.percent_off) net = gross * (1 - coupon.percent_off / 100);
  if (['active', 'past_due'].includes(s.status)) mrr += net;
  return {
    customer: custById[s.customer]?.name ?? s.customer,
    status: s.status,
    created: day(s.created),
    start_date: day(s.start_date),
    cancel_at_period_end: s.cancel_at_period_end,
    canceled_at: day(s.canceled_at),
    discount: coupon
      ? coupon.percent_off
        ? `${coupon.percent_off}% ${coupon.duration}`
        : `${usd(coupon.amount_off)} off ${coupon.duration}`
      : null,
    discount_ids: s.discounts?.length ? s.discounts.length : 0,
    items,
  };
});
out.mrr_estimate_from_subscriptions_usd = usd(mrr);
out.invoice_status = data.invoices.reduce((a, i) => ((a[i.status] = (a[i.status] ?? 0) + 1), a), {});
out.invoice_totals_usd = {
  total: usd(data.invoices.reduce((a, i) => a + i.total, 0)),
  paid: usd(data.invoices.reduce((a, i) => a + i.amount_paid, 0)),
};
out.charge_status = data.charges.reduce((a, c) => ((a[c.status] = (a[c.status] ?? 0) + 1), a), {});
out.currencies = [
  ...new Set([...data.prices.map((p) => p.currency), ...data.invoices.map((i) => i.currency)]),
];
out.customers = data.customers.map((c) => ({
  name: c.name,
  created: day(c.created),
  test_clock: !!c.test_clock,
  country: c.address?.country ?? null,
}));
out.products = data.products.map((p) => ({ name: p.name, active: p.active }));

const jsonAt = process.argv.indexOf('--json');
if (jsonAt > 0) writeFileSync(process.argv[jsonAt + 1], JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
