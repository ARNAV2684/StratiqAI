/**
 * S11.4.1 · A tile's `rowsRef` ("run:<metric>|<period>|<scenario>", written by Nova's reader) as the drill-down
 * drawer's key, so a figure in an answer opens the rows behind it like any figure on a page. The browser can't
 * load Nova's library, so this reads the same format; anything else opens nothing.
 */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function drillKeyOf(ref: string): { metric: string; period: string; scenario: string } | null {
  if (!ref.startsWith('run:')) return null;
  const parts = ref.slice(4).split('|');
  if (parts.length !== 3) return null;
  const [metric, period, scenario] = parts as [string, string, string];
  if (!/^[a-z0-9_:.-]+$/i.test(metric)) return null;
  if (period !== 'as-of' && !MONTH.test(period)) return null;
  if (!['', 'base', 'best', 'worst'].includes(scenario)) return null;
  return { metric, period, scenario };
}
