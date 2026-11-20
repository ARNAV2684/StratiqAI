// Connections: where Nova's numbers come from, and how they flow through the foundational layer to the top layer.
import { ChevronRight, Plus, RefreshCw } from 'lucide-react';
import clsx from 'clsx';
import { BRAND } from '@/config/brand';
import { PageHeader, StatusChip } from '@/components/ui';
import { useApp } from '@/state/app';
import { usePageBriefing } from '@/nova/usePageBriefing';

const SOURCES = [
  { name: 'QuickBooks Online', kind: 'Accounting', reads: 'Profit & loss, invoices, bills, categories', sync: '4 min ago', records: '18,240 entries' },
  { name: 'Stripe', kind: 'Billing', reads: 'Subscriptions, upgrades, cancellations, payouts', sync: '2 min ago', records: '46 subscriptions' },
  { name: 'Mercury (via Plaid)', kind: 'Bank', reads: 'Balances and every transaction', sync: '9 min ago', records: '2 accounts' },
  { name: 'Gusto', kind: 'Payroll', reads: 'Salaries, taxes, benefits, upcoming runs', sync: '1 hr ago', records: '12 people' },
  { name: 'Brex', kind: 'Cards', reads: 'Card spend and new subscriptions', sync: '6 min ago', records: '412 charges' },
  { name: 'HubSpot', kind: 'CRM', reads: 'Pipeline and deals likely to close', sync: '22 min ago', records: '31 open deals' },
];

const AVAILABLE = ['Xero', 'Ramp', 'Rippling', 'Salesforce', 'Google Sheets', 'Chargebee'];

const FLOW = [
  { layer: 'Sources', title: 'Your tools', text: 'Bank, billing, payroll, accounting' },
  { layer: 'Foundational layer', title: 'Math engine', text: 'Deterministic formulas. Every number traceable.' },
  { layer: 'Foundational layer', title: 'Memory', text: 'Decisions, predictions, outcomes, context' },
  { layer: 'Top layer', title: BRAND.assistant, text: 'Explains, warns and advises, in plain English' },
];

export default function Connections() {
  const toast = useApp((s) => s.toast);
  usePageBriefing('connections', [
    {
      anchor: 'conn-flow',
      title: 'How I work',
      text: `I never make numbers up. Your tools feed a math engine that calculates every figure the same way an accountant would. I sit on top: I explain, remember and advise.`,
    },
  ]);

  return (
    <div>
      <PageHeader eyebrow="Connections" title="Where the numbers come from" sub="Read-only connections. Nothing moves money; everything syncs automatically." />

      <section data-nova="conn-flow" aria-label="How your data flows">
        <h2 className="mb-md text-2xl">How your data flows</h2>
        <ol className="panels md:grid-cols-4">
          {FLOW.map((f, i) => (
            <li key={f.title} className="relative p-lg">
              <div className="text-xs text-muted">{f.layer}</div>
              <h3 className={clsx('mt-xs text-xl', i === FLOW.length - 1 && 'text-accent')}>{f.title}</h3>
              <p className="mt-2xs text-sm text-ink-2">{f.text}</p>
              {i < FLOW.length - 1 && (
                <span aria-hidden="true" className="absolute right-[-12px] top-1/2 z-raised hidden h-6 w-6 -translate-y-1/2 place-items-center rounded-full border border-rule bg-paper-2 text-muted md:grid">
                  <ChevronRight size={14} />
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-2xl">
        <div className="mb-sm flex items-baseline justify-between gap-sm">
          <h2 className="text-2xl">Connected</h2>
          <StatusChip tone="gain">{SOURCES.length} syncing</StatusChip>
        </div>
        <div>
          <table className="table">
            <thead>
              <tr>
                <th>Source</th>
                <th className="hidden md:table-cell">{BRAND.assistant} reads</th>
                <th className="text-right">Records</th>
                <th className="text-right">Last sync</th>
              </tr>
            </thead>
            <tbody>
              {SOURCES.map((s) => (
                <tr key={s.name}>
                  <td>
                    <div className="font-medium text-ink">{s.name}</div>
                    <div className="text-xs text-muted">{s.kind}</div>
                    <div className="mt-2xs text-xs text-ink-2 md:hidden">{s.reads}</div>
                  </td>
                  <td className="hidden text-ink-2 md:table-cell">{s.reads}</td>
                  <td className="num text-right text-ink md:whitespace-nowrap">{s.records}</td>
                  <td className="text-right">
                    <button type="button" className="btn btn-sm btn-quiet px-2xs md:-mr-sm md:px-sm" onClick={() => toast(`${s.name} synced just now.`, 'gain')} aria-label={`Sync ${s.name} now, last synced ${s.sync}`}>
                      <RefreshCw size={14} aria-hidden="true" className="hidden md:block" /> {s.sync}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-2xl grid gap-2xl lg:grid-cols-[1fr_380px]">
        <section>
          <h2 className="text-xl">Add a source</h2>
          <div className="mt-sm flex flex-wrap gap-xs">
            {AVAILABLE.map((a) => (
              <button type="button" key={a} onClick={() => toast(`${a} connection is on the roadmap. We'll let you know.`)} className="btn btn-sm">
                <Plus size={14} aria-hidden="true" /> {a}
              </button>
            ))}
          </div>
        </section>
        <section className="panel p-lg">
          <h2 className="text-lg">Accountant access</h2>
          <p className="mt-xs text-sm text-ink-2">
            {BRAND.accountant} ({BRAND.accountantFirm}) has review access. She sees the same numbers, {BRAND.assistant}’s notes, and anything flagged for a human.
          </p>
        </section>
      </div>
    </div>
  );
}
