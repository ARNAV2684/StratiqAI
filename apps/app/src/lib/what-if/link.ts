/**
 * The link that opens the Decision Lab with growth already filled in (the Visual Lab's runway map): whole percents a
 * month, 0 to 20, the editor's own range. Anything else in the link is ignored.
 */
const TOP = 20;

/** '/lab' (or '/lab?range=…') → '…in=12&out=4'. */
export const growthLink = (lab: string, moneyIn: number, moneyOut: number): string =>
  `${lab}${lab.includes('?') ? '&' : '?'}in=${moneyIn}&out=${moneyOut}`;

const percent = (text: string | null): number | null =>
  text !== null && /^\d{1,2}$/.test(text) && Number(text) <= TOP ? Number(text) : null;

/** The growth a link asks for, in the editor's parts per million; null unless both are there. */
export function growthFromLink(
  params: Pick<URLSearchParams, 'get'>,
): { revenueGrowthPpm: number; costGrowthPpm: number } | null {
  const [moneyIn, moneyOut] = [percent(params.get('in')), percent(params.get('out'))];
  return moneyIn === null || moneyOut === null
    ? null
    : { revenueGrowthPpm: moneyIn * 10_000, costGrowthPpm: moneyOut * 10_000 };
}
