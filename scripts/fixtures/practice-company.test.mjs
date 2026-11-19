// S5.4.2 / S5.4.3 · The practice company regenerates to exactly the files in the repo.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generate, OUT_DIR } from './generate-practice-company.mjs';

const sha = (text) => createHash('sha256').update(text).digest('hex');
/** Git on Windows may check files out with CRLF; the generator always writes LF. */
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

function filesUnder(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) filesUnder(full, out);
    else out.push(relative(OUT_DIR, full).split(sep).join('/'));
  }
  return out;
}

describe('practice company fixtures', () => {
  const files = generate();

  it('generates the same bytes twice', () => {
    const again = generate();
    expect([...again.keys()]).toEqual([...files.keys()]);
    for (const [path, text] of files) expect(sha(again.get(path)), path).toBe(sha(text));
  });

  it('matches the files in the repo, with nothing extra on disk', () => {
    for (const [path, text] of files) {
      const full = join(OUT_DIR, path);
      expect(existsSync(full), `${path} is missing: run pnpm fixtures:generate`).toBe(true);
      expect(sha(read(full)), `${path} is out of date: run pnpm fixtures:generate`).toBe(sha(text));
    }
    const onDisk = ['stripe', 'quickbooks', 'canonical'].flatMap((folder) =>
      filesUnder(join(OUT_DIR, folder)),
    );
    expect(onDisk.sort()).toEqual([...files.keys()].sort());
  });

  it('stays under 6 MB', () => {
    let bytes = 0;
    for (const text of files.values()) bytes += Buffer.byteLength(text);
    expect(bytes).toBeLessThan(6 * 1024 * 1024);
  });

  it('ends in the state the live Stripe sandbox holds', () => {
    const list = (name) => JSON.parse(files.get(`stripe/${name}.json`)).data;
    expect(list('customers')).toHaveLength(12);
    expect(
      list('products')
        .map((p) => p.name)
        .sort(),
    ).toEqual(['Annual Growth', 'Growth', 'Scale', 'Starter']);
    expect(list('prices')).toHaveLength(4);
    const subscriptions = list('subscriptions');
    expect(subscriptions.filter((s) => s.status === 'active')).toHaveLength(10);
    expect(subscriptions.filter((s) => s.status === 'canceled')).toHaveLength(2);
    // The twelve November 2026 invoices: all paid, $34,000.00 in total, fees $1,159.60.
    const november = list('invoices').filter((i) => i.created >= Date.UTC(2026, 10, 1) / 1000);
    expect(november).toHaveLength(12);
    expect(november.every((i) => i.status === 'paid')).toBe(true);
    expect(november.reduce((a, i) => a + i.total, 0)).toBe(3400000);
    const fees = list('balance_transactions')
      .filter((b) => b.type === 'charge' && b.created >= Date.UTC(2026, 10, 1) / 1000)
      .reduce((a, b) => a + b.fee, 0);
    expect(fees).toBe(115960);
    // Monthly value of the ten active subscriptions: $17,200.
    const mrr = subscriptions
      .filter((s) => s.status === 'active')
      .reduce((a, s) => {
        const price = s.items.data[0].price;
        return a + (price.recurring.interval === 'year' ? price.unit_amount / 12 : price.unit_amount);
      }, 0);
    expect(mrr).toBe(1720000);
  });
});
