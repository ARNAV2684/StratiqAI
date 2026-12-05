/**
 * Cash Forecast's four burns, side by side (S9.3.1). Arnav, 30 Nov 2026: "Four small cards side by side", built
 * like Home's cards: the range's last whole month, its plain line from the word list (`docs/design/vocabulary.md`),
 * the earlier period with Compare on, and "Explain" with the maths from saved figures (`docs/engine/rules.md` §4).
 * Every figure is a saved row, looked up (rule 6).
 */
import type { SavedRun } from '@stratiq/mock-run';
import { cardKit, type CardId, type HomeCard } from '@/lib/home/cards';
import type { View } from '@/lib/shell/date-range';

interface BurnDef {
  id: CardId;
  plain: string;
  formula: string;
  /** The saved figures the rule uses, named, before the burn itself. */
  parts: [label: string, metric: string][];
}

const BURNS: [string, BurnDef][] = [
  [
    'Gross Burn',
    {
      id: 'gross_burn',
      plain:
        'What the business cost to run this month, from your profit and loss: cost of goods sold plus operating expenses.',
      formula: 'Gross Burn = Cost of goods sold + Expenses',
      parts: [
        ['Cost of goods sold', 'cogs'],
        ['Expenses', 'expenses'],
      ],
    },
  ],
  [
    'Cash Burn',
    {
      id: 'cash_burn',
      plain:
        'All the money that left your bank accounts, including loan payments, interest and owner payouts. Credit card payments and transfers between your own accounts are left out.',
      formula: 'Cash Burn = Operating cash outflows + Financing outflows + Equipment and other investments',
      parts: [
        ['Operating cash outflows', 'operating_cash_outflows'],
        ['Financing outflows', 'financing_outflows'],
        // ADR-0102: buying equipment and other fixed assets.
        ['Equipment and other investments', 'investing_outflows'],
      ],
    },
  ],
  [
    'Operating Net Burn',
    {
      id: 'operating_net_burn',
      plain:
        'What running the business cost in cash: operating money out minus operating money in, with all financing and equipment purchases left out.',
      formula: 'Operating Net Burn = Operating cash outflows − Operating cash inflows',
      parts: [
        ['Operating cash outflows', 'operating_cash_outflows'],
        ['Operating cash inflows', 'operating_cash_inflows'],
      ],
    },
  ],
  [
    'Net Cash Burn',
    {
      id: 'net_cash_burn',
      plain:
        'How much your cash went down: all money out minus money in from the business. This is the burn that runway uses.',
      formula: 'Net Cash Burn = Cash Burn − Cash Revenue',
      parts: [
        ['Cash Burn', 'cash_burn'],
        ['Cash Revenue', 'cash_revenue'],
      ],
    },
  ],
];

export function burnCards(run: SavedRun, view: View): HomeCard[] {
  const kit = cardKit(run, view);
  return BURNS.map(([name, def]) => {
    const card = kit.monthly(def.id);
    return {
      id: def.id,
      title: name,
      ...card,
      upIsGood: false,
      plain: def.plain,
      technical: name,
      maths: [
        {
          formula: def.formula,
          steps: [
            ...def.parts.map(([label, metric]) => ({
              label: `${label}, ${kit.month}`,
              figure: kit.at(metric),
            })),
            { label: `${name}, ${kit.month}`, figure: card.main },
          ],
        },
      ],
      ask: { question: `What’s behind our ${name} for ${kit.month}?`, about: kit.about(card.main) },
      // These cards sit in their room already; the rows behind them are the drill-down (chunk E).
      more: null,
    };
  });
}
