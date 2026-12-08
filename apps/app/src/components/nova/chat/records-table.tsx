'use client';
/**
 * The records behind an answer, as a table with bars (fix, Arnav 5 Dec 2026: "The AI response is very
 * messy… it should be in columns or in visualizations", then "Table with bars (Recommended)").
 *
 * One row per record, biggest first: who, what kind of record, the date and the amount, with a bar showing
 * how big it is next to the others. Every figure is the server's checked text in `.num`, so Hide numbers
 * covers it; the bars only draw the saved amounts and add no number of their own.
 */
import type { NovaAnswer } from '@/lib/nova/chat-types';

type AnswerRecord = NonNullable<NovaAnswer['records']>[number];

export function RecordsTable({ records }: { records: AnswerRecord[] }) {
  if (records.length === 0) return null;
  const biggest = Math.max(...records.map((r) => Math.abs(r.amount ?? 0)), 1);
  return (
    <section className="mt-lg" aria-label="The records behind this answer">
      <h3 className="label mb-xs">The records behind it</h3>
      <table className="w-full border-collapse text-sm">
        <thead className="sr-only">
          <tr>
            <th scope="col">Who</th>
            <th scope="col">Type and date</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => {
            const share = r.amount === null ? 0 : Math.max(2, (Math.abs(r.amount) / biggest) * 100);
            return (
              <tr key={r.rowId} className="border-t border-rule align-top" data-slot="record-row">
                <td className="py-xs pr-sm" colSpan={2}>
                  <div className="font-medium text-ink">{r.who || 'No name on the record'}</div>
                  <div className="text-xs text-muted">
                    {r.what}
                    {r.what && r.date ? ' · ' : ''}
                    {r.date && <span className="num">{r.date}</span>}
                  </div>
                  <div
                    className="mt-2xs h-[6px] w-full overflow-hidden rounded-full bg-paper-3"
                    aria-hidden="true"
                  >
                    <div className="h-full rounded-full bg-cool" style={{ width: `${share}%` }} />
                  </div>
                </td>
                <td className="whitespace-nowrap py-xs text-right text-md text-ink">
                  {r.display ? (
                    <span className="num">{r.display}</span>
                  ) : (
                    <span className="text-xs text-muted">Not in US dollars</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
