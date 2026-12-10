/**
 * Growth picked on the runway map, for the Decision Lab's editor: whole percents a month, 0 to 20, the editor's own
 * range. The map sits on the Decision Lab itself since 10 Dec 2026 (it was the Visual Lab's, which linked here), so a
 * click fills the editor in place (`growthPicked`); a link made before still opens with its growth filled in.
 */
const TOP = 20;

/** '/lab' (or '/lab?range=…') → '…in=12&out=4'. */
export const growthLink = (lab: string, moneyIn: number, moneyOut: number): string =>
  `${lab}${lab.includes('?') ? '&' : '?'}in=${moneyIn}&out=${moneyOut}`;

const percent = (text: string | null): number | null =>
  text !== null && /^\d{1,2}$/.test(text) && Number(text) <= TOP ? Number(text) : null;

/** Whole percents a month, money in then money out, in the editor's parts per million. */
export const growthPicked = (moneyIn: number, moneyOut: number) => ({
  revenueGrowthPpm: moneyIn * 10_000,
  costGrowthPpm: moneyOut * 10_000,
});

/** The growth a link asks for, in the editor's parts per million; null unless both are there. */
export function growthFromLink(
  params: Pick<URLSearchParams, 'get'>,
): { revenueGrowthPpm: number; costGrowthPpm: number } | null {
  const [moneyIn, moneyOut] = [percent(params.get('in')), percent(params.get('out'))];
  return moneyIn === null || moneyOut === null ? null : growthPicked(moneyIn, moneyOut);
}
