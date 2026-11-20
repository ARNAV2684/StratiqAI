import type { Metadata } from 'next';
import { AS_OF, findResult, mockRunReader, PRACTICE_COMPANY_ID, seriesOf } from '@stratiq/mock-run';
import { NovaGallery } from './nova-gallery';

export const metadata: Metadata = {
  title: 'Nova design system · StratiqAI',
  description: "Nova's look: tokens, type, modes, base pieces and charts, on the practice run.",
};

/**
 * Nova's gallery (S2.2.2): every piece of Nova's look on one page, in Paper and Graphite. The charts
 * read the practice saved run (S2.2.6); this page only looks values up.
 */
export default async function DesignPage() {
  const run = await mockRunReader.latest(PRACTICE_COMPANY_ID);
  const toPoints = (metric: string, scenario: '' | 'base' | 'best' | 'worst' = '') =>
    seriesOf(run, metric, scenario).map((r) => ({ month: r.period, cents: r.value ?? 0 }));
  const history = toPoints('cash_month_end');
  const cashOut = findResult(run, 'projected_runway_month', AS_OF, 'base')?.value ?? null;
  return (
    <NovaGallery
      asOf={run.company.data_as_of}
      company={run.company.name}
      history={history}
      paths={{
        base: toPoints('forecast_ending_cash', 'base'),
        best: toPoints('forecast_ending_cash', 'best'),
        worst: toPoints('forecast_ending_cash', 'worst'),
      }}
      cashOut={cashOut === null ? null : String(cashOut)}
      cash={findResult(run, 'cash_month_end', '2026-10')?.value ?? null}
      mrr={seriesOf(run, 'mrr').map((r) => r.value ?? 0)}
    />
  );
}
