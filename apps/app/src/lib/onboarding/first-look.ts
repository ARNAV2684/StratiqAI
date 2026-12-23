/**
 * The first look (S4.2.7): the few saved figures a founder sees first, picked out of their own run and
 * put into words. Nothing is worked out here (rule 6); a figure the run doesn't have says so.
 */
import { cents, monthCount, monthLong, monthsX100 } from '@stratiq/ui/nova';
import { AS_OF, findResult, type SavedRun } from '@stratiq/mock-run';
import { cashFlowPositiveMonth, lastsWholeForecast, lastsWords } from '@/lib/format/month-words';
import { monthly } from '@/lib/home/nova-read';
import { trackCallsFrom, type TrackRecordView } from '@/lib/memory/track-record';
import { lastCompleteMonth } from '@/lib/shell/date-range';

export interface FirstLookFigure {
  label: string;
  value: string;
  note: string | null;
}

export interface FirstLookView {
  headline: string;
  detail: string | null;
  figures: FirstLookFigure[];
  record: Pick<TrackRecordView, 'calls' | 'hits' | 'items'>;
}

const MISSING = 'Not enough history yet';

export function firstLookView(run: SavedRun, stripeConnected: boolean): FirstLookView {
  const asOf = (metric: string, scenario?: 'base') => {
    const row = findResult(run, metric, AS_OF, scenario);
    return row && row.unit !== 'unavailable' ? row.value : null;
  };
  const monthsLeft = asOf('projected_runway_months_from_now', 'base');
  const projected =
    cashFlowPositiveMonth(run) !== null ||
    lastsWholeForecast(run) ||
    asOf('projected_runway_month', 'base') !== null;

  const month = run.company.data_as_of ? lastCompleteMonth(run.company.data_as_of) : '';
  const thisMonth = run.company.data_as_of.slice(0, 7);
  const cash = asOf('available_cash');
  const burn = monthly(run, 'net_cash_burn', month);
  const mrr = monthly(run, 'mrr', thisMonth) ?? monthly(run, 'mrr', month);
  const runway = asOf('current_runway_months');

  const mrrFigure: FirstLookFigure = !stripeConnected
    ? { label: 'MRR', value: 'Not connected', note: 'Connect Stripe any time from Connections.' }
    : mrr
      ? {
          label:
            mrr.period > month ? `MRR, ${monthLong(mrr.period)} so far` : `MRR, ${monthLong(mrr.period)}`,
          value: cents(mrr.value),
          note: 'Monthly recurring revenue, from Stripe',
        }
      : { label: 'MRR', value: '—', note: MISSING };

  return {
    headline: projected ? `Your money ${lastsWords(run)}.` : 'Your first numbers are ready.',
    detail: !projected
      ? 'There isn’t enough history in your books yet to forecast how long your money lasts.'
      : monthsLeft !== null
        ? `That’s ${monthCount(monthsLeft)} from now, on the base case.`
        : 'That’s on the base case.',
    figures: [
      { label: 'Cash today', value: cents(cash), note: cash === null ? MISSING : 'From QuickBooks' },
      burn
        ? {
            label: `${burn.value < 0 ? 'Made' : 'Net burn'}, ${monthLong(burn.period)}`,
            value: cents(Math.abs(burn.value)),
            note:
              burn.value < 0
                ? 'More came in than went out that month'
                : 'What left the bank that month, after money in',
          }
        : { label: 'Net burn', value: '—', note: MISSING },
      mrrFigure,
      ...(runway !== null
        ? [
            {
              label: 'Runway at today’s burn',
              value: monthsX100(runway),
              note: 'If spending stays as it has been',
            },
          ]
        : []),
    ],
    record: trackCallsFrom(run.results),
  };
}
