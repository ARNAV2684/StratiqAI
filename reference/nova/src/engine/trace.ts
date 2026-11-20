// "Trace to source": any October number → the transactions behind it, with a tie-out check.
import { CATEGORY_LABEL, type SpendCategory } from '@/data/company';
import { OCTOBER_LEDGER, TREASURY_BALANCE, type LedgerGroup, type LedgerLine } from '@/data/ledger';
import { LAST, SNAP } from './metrics';

export type TraceId = LedgerGroup | 'revenue' | 'spend' | 'netBurn' | 'cash';

export interface TraceGroup {
  label: string;
  sign: 1 | -1; // -1 when the group is subtracted (e.g. money in, inside net burn)
  lines: LedgerLine[];
  total: number;
}

export interface Trace {
  id: TraceId;
  title: string;
  plain: string;
  expected: number; // the number shown on screen
  groups: TraceGroup[];
  total: number; // what the transactions add up to
  ties: boolean;
}

const SPEND_CATS = Object.keys(CATEGORY_LABEL) as SpendCategory[];
const sum = (lines: LedgerLine[]) => lines.reduce((a, l) => a + l.amount, 0);
const group = (g: LedgerGroup, sign: 1 | -1 = 1): TraceGroup => ({
  label: g === 'subscriptions' ? 'Subscriptions' : g === 'services' ? 'Services & onboarding' : CATEGORY_LABEL[g],
  sign,
  lines: OCTOBER_LEDGER[g],
  total: sum(OCTOBER_LEDGER[g]),
});

/** The October figure each ledger group must tie to. */
export const expectedFor = (g: LedgerGroup) =>
  g === 'subscriptions' ? LAST.record.mrr : g === 'services' ? LAST.record.services : LAST.record.spend[g];

function build(id: TraceId, title: string, plain: string, expected: number, groups: TraceGroup[]): Trace {
  const total = groups.reduce((a, g) => a + g.sign * g.total, 0);
  return { id, title, plain, expected, groups, total, ties: Math.round(total) === Math.round(expected) };
}

export function traceFor(id: TraceId): Trace {
  switch (id) {
    case 'revenue':
      return build(id, 'Money in · October', 'Every dollar customers paid us in October.', SNAP.revenue, [group('subscriptions'), group('services')]);
    case 'spend':
      return build(id, 'Money out · October', 'Every dollar that left the company in October.', SNAP.spend, SPEND_CATS.map((c) => group(c)));
    case 'netBurn':
      return build(id, 'What we lost · October', 'Money out minus money in. Spending is added, income is subtracted.', SNAP.netBurn, [
        ...SPEND_CATS.map((c) => group(c)),
        { ...group('subscriptions', -1), label: 'Subscriptions (money in)' },
        { ...group('services', -1), label: 'Services (money in)' },
      ]);
    case 'cash': {
      const operating = SNAP.cash - TREASURY_BALANCE;
      const lines: LedgerLine[] = [
        { date: 'Nov 12', payee: 'Mercury · Operating', memo: 'Checking ••2291', source: 'Mercury', ref: 'live balance', amount: operating },
        { date: 'Nov 12', payee: 'Mercury · Treasury', memo: 'T-bill fund, same-day access', source: 'Mercury', ref: 'live balance', amount: TREASURY_BALANCE },
      ];
      return build(id, 'Money in the bank', 'Live balances, pulled from the bank this morning.', SNAP.cash, [{ label: 'Bank accounts', sign: 1, lines, total: sum(lines) }]);
    }
    case 'subscriptions':
    case 'services':
      return build(id, `${group(id).label} · October`, 'Payments that make up this line.', expectedFor(id), [group(id)]);
    default:
      return build(id, `${CATEGORY_LABEL[id]} · October`, 'Every payment that makes up this line.', expectedFor(id), [group(id)]);
  }
}
