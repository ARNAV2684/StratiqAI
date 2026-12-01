/**
 * S9.6.4 (S9 piece G) · "Just landed": the newest money in, from the raw store (Arnav, 2 Dec 2026: "Last 5,
 * past 7 days"). Stripe payouts that arrived, and QuickBooks deposits into a bank account, in the 7 days up to
 * the data's date, newest first, at most 5. Each amount is the stored row's own amount (it matches the raw
 * store, S9.6.4's "Done when"); nothing is added up.
 *
 * - A payout already matched to its QuickBooks deposit (`record_links`, S7.4.5) shows once, as the payout.
 * - Deleted and non-USD rows are left out (L14: USD only).
 * - Read with the signed-in person's client, so the tables' policy (`can_read_company_data`) decides: only the
 *   person's own company's rows come back, and every query names that company too.
 */
import type { Db } from '../types';
import { DbError } from '../queries/accounts';

export interface Landed {
  date: string;
  name: string;
  amount: number;
  direction: 'in' | 'out';
  source: 'quickbooks' | 'stripe';
}

export interface PayoutRow {
  id: string;
  amount_cents: number;
  status: string;
  arrival_date: string | null;
  is_non_usd: boolean | null;
  deleted_at: string | null;
}

export interface DepositRow {
  txn_id: string;
  txn_type: string;
  txn_date: string;
  amount_cents: number;
  basis: string;
  counterparty: string | null;
  is_non_usd: boolean | null;
  deleted_at: string | null;
}

export const LANDED_DAYS = 7;
export const LANDED_MAX = 5;

/** 'YYYY-MM-DD' moved by `days`. */
function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The window: the 7 days up to and including `asOf`. */
export function landedWindow(asOf: string): { from: string; to: string } {
  return { from: addDays(asOf, -(LANDED_DAYS - 1)), to: asOf };
}

/** Picks what just landed from the stored rows: pure, for the tests and for the reader below. */
export function pickLanded(
  payouts: readonly PayoutRow[],
  deposits: readonly DepositRow[],
  linkedTxnIds: ReadonlySet<string>,
  asOf: string,
): Landed[] {
  const { from, to } = landedWindow(asOf);
  const inWindow = (day: string | null): day is string => day !== null && day >= from && day <= to;
  const out: Landed[] = [];
  for (const p of payouts) {
    if (p.status !== 'paid' || p.deleted_at || p.is_non_usd || !inWindow(p.arrival_date)) continue;
    out.push({
      date: p.arrival_date,
      name: 'Stripe payout',
      amount: p.amount_cents,
      direction: 'in',
      source: 'stripe',
    });
  }
  const seen = new Set<string>();
  for (const d of deposits) {
    if (d.txn_type !== 'Deposit' || d.basis !== 'accrual' || d.deleted_at || d.is_non_usd) continue;
    if (d.amount_cents <= 0 || !inWindow(d.txn_date) || linkedTxnIds.has(d.txn_id) || seen.has(d.txn_id))
      continue;
    seen.add(d.txn_id);
    out.push({
      date: d.txn_date,
      name: d.counterparty ?? 'QuickBooks deposit',
      amount: d.amount_cents,
      direction: 'in',
      source: 'quickbooks',
    });
  }
  return out
    .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount || a.name.localeCompare(b.name))
    .slice(0, LANDED_MAX);
}

/** Reads the window's payouts, bank deposits and payout links for one company, then picks. */
export async function readLanded(db: Db, companyId: string, asOf: string): Promise<Landed[]> {
  const { from, to } = landedWindow(asOf);
  const fail = (op: string, code: string | undefined): never => {
    throw new DbError(op, code, 'the read failed');
  };
  const payouts = await db
    .from('stripe_payouts')
    .select('id, amount_cents, status, arrival_date, is_non_usd, deleted_at')
    .eq('company_id', companyId)
    .gte('arrival_date', from)
    .lte('arrival_date', to);
  if (payouts.error) fail('landed.payouts', payouts.error.code);
  const banks = await db.from('qb_accounts').select('id').eq('company_id', companyId).eq('is_bank', true);
  if (banks.error) fail('landed.banks', banks.error.code);
  const bankIds = (banks.data ?? []).map((b) => b.id);
  let deposits: DepositRow[] = [];
  if (bankIds.length > 0) {
    const lines = await db
      .from('qb_ledger_lines')
      .select('txn_id, txn_type, txn_date, amount_cents, basis, counterparty_id, is_non_usd, deleted_at')
      .eq('company_id', companyId)
      .in('account_id', bankIds)
      .eq('txn_type', 'Deposit')
      .gte('txn_date', from)
      .lte('txn_date', to);
    if (lines.error) fail('landed.deposits', lines.error.code);
    const ids = [
      ...new Set((lines.data ?? []).map((l) => l.counterparty_id).filter((x): x is string => !!x)),
    ];
    const names = new Map<string, string>();
    if (ids.length > 0) {
      const people = await db
        .from('counterparties')
        .select('id, name')
        .eq('company_id', companyId)
        .in('id', ids);
      if (people.error) fail('landed.counterparties', people.error.code);
      for (const p of people.data ?? []) names.set(p.id, p.name);
    }
    deposits = (lines.data ?? []).map((l) => ({
      txn_id: l.txn_id,
      txn_type: l.txn_type,
      txn_date: l.txn_date,
      amount_cents: l.amount_cents,
      basis: l.basis,
      counterparty: l.counterparty_id ? (names.get(l.counterparty_id) ?? null) : null,
      is_non_usd: l.is_non_usd,
      deleted_at: l.deleted_at,
    }));
  }
  let linked = new Set<string>();
  const txnIds = [...new Set(deposits.map((d) => d.txn_id))];
  if (txnIds.length > 0) {
    const links = await db
      .from('record_links')
      .select('qb_txn_id')
      .eq('company_id', companyId)
      .in('qb_txn_id', txnIds);
    if (links.error) fail('landed.links', links.error.code);
    linked = new Set((links.data ?? []).map((l) => l.qb_txn_id).filter((x): x is string => !!x));
  }
  return pickLanded(payouts.data ?? [], deposits, linked, asOf);
}
