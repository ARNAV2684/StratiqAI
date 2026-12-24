/**
 * The one search box (S9.1.3). Arnav, 30 Nov 2026: "One search box": Ctrl K / ⌘K opens one search list
 * over pages, numbers, customers and vendors, and the last line is always "Ask Nova: …", which opens
 * Nova's chat with the words. Before anything is typed, the list holds the pages to jump to.
 *
 * Only names are searched and shown, never amounts, so a search list on a shared screen gives nothing away.
 * Numbers, customers and vendors come from the company's own saved run: no run, none of them.
 */
import type { SavedRun } from '@stratiq/mock-run';

export type SearchItem =
  | { kind: 'page'; label: string; to: string }
  | { kind: 'number' | 'customer' | 'vendor'; label: string; hint: string; to: string }
  | { kind: 'ask'; label: string; question: string };

export interface SearchPage {
  to: string;
  label: string;
}

/**
 * The numbers search knows: the saved metric, its name exactly as `docs/design/vocabulary.md` spells it
 * ("AI and cloud spend" as the Spending page names it) and the page it lives on. A number is offered only
 * when the run carries it.
 */
const NUMBERS: { metric: string; label: string; to: string }[] = [
  { metric: 'available_cash', label: 'Available Cash', to: '/forecast' },
  { metric: 'projected_runway_months_from_now', label: 'Runway if past growth continues', to: '/forecast' },
  { metric: 'current_runway_months', label: 'Runway at today’s burn', to: '/forecast' },
  { metric: 'lowest_projected_balance', label: 'Lowest projected balance', to: '/forecast' },
  { metric: 'gross_burn', label: 'Gross Burn', to: '/forecast' },
  { metric: 'cash_burn', label: 'Cash Burn', to: '/forecast' },
  { metric: 'operating_net_burn', label: 'Operating Net Burn', to: '/forecast' },
  { metric: 'net_cash_burn', label: 'Net Cash Burn', to: '/forecast' },
  { metric: 'cash_revenue', label: 'Cash Revenue', to: '/revenue' },
  { metric: 'mrr', label: 'MRR', to: '/revenue' },
  { metric: 'arr', label: 'ARR', to: '/revenue' },
  { metric: 'churned_mrr', label: 'Churned MRR', to: '/revenue' },
  { metric: 'mrr_churn_rate', label: 'MRR churn rate', to: '/revenue' },
  { metric: 'customer_churn_rate', label: 'Customer churn rate', to: '/revenue' },
  { metric: 'expansion_mrr', label: 'Expansion MRR', to: '/revenue' },
  { metric: 'contraction_mrr', label: 'Contraction MRR', to: '/revenue' },
  { metric: 'top_customer_concentration', label: 'Top customer concentration', to: '/revenue' },
  { metric: 'net_income', label: 'Profit and loss', to: '/spending' },
  { metric: 'ai_cloud_spend_total', label: 'AI and cloud spend', to: '/spending' },
];

/** The keyed families whose names are searched, and the page each opens. */
const KEYED = [
  { kind: 'customer', prefix: 'mrr_by_customer:', to: '/revenue' },
  { kind: 'vendor', prefix: 'expense_by_vendor:', to: '/spending' },
] as const;

/** Everything search can find for this company: its pages, and the names in its saved run. */
export function searchIndex(run: SavedRun | null, pages: readonly SearchPage[]): SearchItem[] {
  const pageName = (to: string) => pages.find((p) => p.to === to)?.label ?? '';
  const items: SearchItem[] = pages.map((p) => ({ kind: 'page', label: p.label, to: p.to }));
  if (!run) return items;

  const metrics = new Set(run.results.map((r) => r.metric));
  for (const n of NUMBERS)
    if (metrics.has(n.metric)) items.push({ kind: 'number', label: n.label, hint: pageName(n.to), to: n.to });

  for (const family of KEYED) {
    const seen = new Set<string>();
    for (const r of run.results) {
      // The ':none' bucket (spending with no vendor) is not a vendor.
      if (!r.metric.startsWith(family.prefix) || r.metric === `${family.prefix}none` || !r.label) continue;
      if (seen.has(r.label)) continue;
      seen.add(r.label);
      items.push({ kind: family.kind, label: r.label, hint: pageName(family.to), to: family.to });
    }
  }
  return items;
}

const ORDER: SearchItem['kind'][] = ['page', 'number', 'customer', 'vendor'];
/** At most this many of each kind, so the list stays short enough to read. */
const PER_KIND = 5;

/** What the box finds for the words typed: every word in the name, then "Ask Nova: …" last. */
export function searchShell(index: readonly SearchItem[], query: string): SearchItem[] {
  const question = query.trim();
  // An empty box lists the pages to jump to; there is nothing to ask Nova yet.
  if (!question) return index.filter((i) => i.kind === 'page');
  const words = question.toLowerCase().split(/\s+/);
  const hits = index.filter((i) => words.every((w) => i.label.toLowerCase().includes(w)));
  const found = ORDER.flatMap((kind) => hits.filter((i) => i.kind === kind).slice(0, PER_KIND));
  return [...found, { kind: 'ask', label: `Ask Nova: “${question}”`, question }];
}
