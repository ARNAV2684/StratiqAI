# Why our number may differ from Stripe or QuickBooks

Back to the [engine index](README.md) · the exact rules: [rules.md section 12](rules.md#12-our-number-against-stripes-and-quickbooks-oq10)

Written 30 Nov 2026 for S8.6.3. **This page is for founders, the app and Nova (the AI CFO).** When a founder asks why StratiqAI shows a different MRR or revenue than Stripe or QuickBooks, the answer comes from here. The app and Nova use these words; they never work a number out themselves. Every gap and its reason is saved with each engine run, so the answer always names the real customer and the real amount.

## In one line

StratiqAI counts what your customers are actually invoiced, month by month. Stripe's MRR figure counts what their plans say today, and QuickBooks counts income when it is booked. Most of the time all three agree. When they don't, there is always a reason, and we name it.

## Our MRR against Stripe's MRR

**How we count MRR:** every subscription's latest invoice, after discounts, without tax, with an annual plan spread over 12 months. Refunds and failed payments don't change it.

**How Stripe's figure is worked out:** every active (or past-due) subscription's current plan price × quantity, a month's worth, **before** discounts.

So the two can differ for four reasons. StratiqAI splits every cent of the difference into them, customer by customer:

| Reason                                 | What it means                                                                                                                                                                        | Example                                                                                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A discount**                         | The customer has a coupon or discount. Stripe's figure ignores it; we count what they really pay.                                                                                    | A $1,000 plan with 20% off: Stripe shows $1,000, we show $800. The $200 is the discount.                                                                         |
| **The price differs from the invoice** | The plan on the subscription isn't what the customer was last invoiced: a plan change or a new number of seats not invoiced yet, or an invoice changed by hand.                      | Atlas Robotics pays $2,400 a month, but its subscription still says the $1,800 Growth plan: Stripe shows $1,800, we show $2,400. (Northstar, the sample company) |
| **No invoice yet**                     | The subscription has started, but no invoice covers today yet. Stripe counts its price; we start counting at its first invoice.                                                      | A customer signs up on the 10th and is first billed on the 1st: until then Stripe counts them and we don't.                                                      |
| **Ended**                              | Stripe no longer counts the subscription (it was cancelled, or Stripe stopped billing it), but its last invoice still covers today. We keep counting it until that invoice runs out. | A customer cancels today; their paid month runs to the 30th. Stripe drops them now, we drop them next month.                                                     |

The reasons always add up to the whole difference, to the cent. On the practice company the two figures are the same ($17,200). On Northstar, Stripe shows $17,200 and we show $17,300: Atlas Robotics' upgrade (−$600 from Stripe's side) and Delta Commerce's downgrade to $1,300 against an $1,800 plan (+$500).

## Our MRR against QuickBooks revenue

Each finished month, StratiqAI compares the income QuickBooks booked with MRR. Small gaps are normal. **A gap of more than 10% is saved with its reason** (the alert a founder sees comes later, in S13):

| Reason              | What it means                                                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **An annual plan**  | A customer paid for a whole year that month. QuickBooks books the year's payment as income at once; MRR counts one twelfth of it each month.        |
| **One-off charges** | Something that isn't a subscription was invoiced that month: a setup fee, a one-time project, hours billed by hand. It is income, but it isn't MRR. |
| **Timing**          | Neither of those: usually income booked in a different month from the invoice, or revenue that doesn't come through Stripe.                         |

When both an annual plan and a one-off charge were invoiced in the same month, the annual plan is named, because it is usually the bigger one. On the practice company two months are more than 10% apart: August 2025 (one-off charges) and November 2025 (an annual plan).

## How Nova explains it

Nova reads the saved gap and its reason and says it in this order: the two figures, the difference, the reason, and the customer or month behind it. For example: "Stripe shows $17,200 of MRR and we show $17,300. The $100 difference is two plan changes not yet on the subscriptions: Atlas Robotics now pays $2,400 against a $1,800 plan, and Delta Commerce pays $1,300 against $1,800." Nova never guesses a reason the run doesn't have.
