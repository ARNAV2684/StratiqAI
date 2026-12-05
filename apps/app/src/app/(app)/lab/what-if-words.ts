/**
 * S10.3.3, S10.4.1 · A saved what-if and Nova's prediction, written for people. Only formatting: every value is
 * the saved one (rule 6).
 */
import type { LinePrediction, Prediction, WhatIfChange } from '@stratiq/db/decisions';
import { cents, monthLong, ppm } from '@stratiq/ui/nova';

const signed = (value: number) => `${value > 0 ? '+' : ''}${ppm(value)}`;

/** The standard caps (rules.md section 11). */
const STANDARD = { first: 200_000, second: 100_000 } as const;

/** Each input of a what-if, as a label and its value in words, for the version list and "compare". */
export function choiceRows(c: WhatIfChange): [string, string][] {
  return [
    [
      'Revenue growth',
      c.revenueGrowthPpm === null ? 'Follows Base' : `${signed(c.revenueGrowthPpm)} a month`,
    ],
    ['Expense growth', c.costGrowthPpm === null ? 'Follows Base' : `${signed(c.costGrowthPpm)} a month`],
    [
      'First-year cap',
      c.capFirstYearPpm === null ? `Standard (${ppm(STANDARD.first, 0)})` : ppm(c.capFirstYearPpm, 0),
    ],
    [
      'Second-year cap',
      c.capSecondYearPpm === null ? `Standard (${ppm(STANDARD.second, 0)})` : ppm(c.capSecondYearPpm, 0),
    ],
    ['Hires', hiresInWords(c.hires)],
  ];
}

/** "2 people at $15,000 each from March 2027; 1 person at $10,000 each from January 2027", or "None". */
export function hiresInWords(hires: WhatIfChange['hires']): string {
  if (hires.length === 0) return 'None';
  return hires
    .map(
      (h) =>
        `${h.people} ${h.people === 1 ? 'person' : 'people'} at ${cents(h.monthlyCostCents)} each from ${monthLong(h.startMonth)}`,
    )
    .join('; ');
}

/** "lasts until July 2027", "never runs out", "lasts more than 24 months", "had run out already". */
export function lineInWords(line: LinePrediction): string {
  // ADR-0101: the line turned cash-flow positive and never ran out.
  if (line.runwayStatus === 'cash_flow_positive') return 'never runs out';
  if (line.runwayStatus === 'more_than_24_months') return 'lasts more than 24 months';
  if (line.runwayStatus === 'out_of_cash_now') return 'had run out already';
  return `lasts until ${monthLong(line.runwayMonth)}`;
}

/** "Nova said the money lasts until July 2027 (Base then: until November 2027)." */
export function predictionInWords(p: Prediction | null): string | null {
  if (p === null) return null;
  const base = p.base === null ? '' : ` (Base then: ${lineInWords(p.base).replace(/^lasts /, '')})`;
  return `Nova said the money ${lineInWords(p.custom)}${base}.`;
}
