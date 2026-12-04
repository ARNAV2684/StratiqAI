/**
 * A saved figure in words, by its unit (S9 chunks C–E): money, months, a month, a count, a share, a growth rate or a
 * yes/no. A missing figure is "—", never zero. Formatting only (rule 6).
 */
import { bp, cents, count, monthCount, monthLong, monthsX100, ppm } from '@stratiq/ui/nova';
import type { Figure } from './cards';

/** `rateDigits`: decimal places on a growth rate, the founder's choice in Settings (polish item 8). */
export function figureText(f: Pick<Figure, 'metric' | 'value' | 'unit'> | undefined, rateDigits = 2): string {
  if (!f || f.value === null) return '—';
  switch (f.unit) {
    case 'cents':
      return cents(f.value);
    case 'months_x100':
      return monthsX100(f.value);
    case 'yyyymm':
      return monthLong(f.value);
    case 'count':
      return f.metric.endsWith('_months_from_now') ? monthCount(f.value) : count(f.value);
    case 'bp':
      return bp(f.value);
    case 'ppm':
      return ppm(f.value, rateDigits);
    case 'flag':
      return f.value ? 'Yes' : 'No';
    default:
      return '—';
  }
}
