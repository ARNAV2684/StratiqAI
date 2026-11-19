'use client';

import type { ReactNode } from 'react';
import { Explain, MetricCard, formatMonth } from '@stratiq/ui';
import type { MetricCardProps } from '@stratiq/ui';
import { drillMeta, drills, forecastMonths, historyMonths } from '../mock-data';
import { useAsk, useDrill, useRange } from './providers';

/** The last N labels and values of a finished history series, for the chosen date range. */
export function useHistorySlice() {
  const { monthsShown } = useRange();
  const from = historyMonths.length - monthsShown;
  return {
    labels: historyMonths.slice(from).map((m) => formatMonth(m)),
    slice: (series: readonly number[]) => series.slice(from),
  };
}

export const forecastLabels = forecastMonths.map((m) => formatMonth(m));

/**
 * A metric card wired to the prototype: "More details" opens the rows behind the number,
 * the footer holds the Explain pattern, and the comparison hides when "Compare" is off.
 */
export function DrillMetricCard({
  drill,
  comparison,
  explain = true,
  ...card
}: Omit<MetricCardProps, 'onMoreDetails' | 'footer' | 'term'> & {
  drill: string;
  explain?: boolean;
  term?: string;
}) {
  const { openDrill } = useDrill();
  const { openAsk } = useAsk();
  const { range } = useRange();
  const spec = drills[drill];
  return (
    <MetricCard
      term={spec?.title}
      {...card}
      comparison={range.compare ? comparison : undefined}
      onMoreDetails={() => openDrill(drill)}
      footer={
        explain && spec ? (
          <Explain
            term={spec.title}
            plain={spec.plain}
            formula={spec.formula}
            maths={spec.maths}
            note={drillMeta}
            onAsk={() => openAsk(spec.question)}
          />
        ) : undefined
      }
    />
  );
}

/** A number that opens its rows when clicked: "a click from any number to the rows behind it". */
export function DrillNumber({
  drill,
  children,
  label,
}: {
  drill: string;
  children: ReactNode;
  label: string;
}) {
  const { openDrill } = useDrill();
  return (
    <button
      type="button"
      className="sq-link-button"
      style={{ font: 'inherit', fontWeight: 'var(--sq-weight-bold)' }}
      onClick={() => openDrill(drill)}
    >
      <span data-sq-number="">{children}</span>
      <span className="sq-sr-only">, {label}: see the rows behind this number</span>
    </button>
  );
}
