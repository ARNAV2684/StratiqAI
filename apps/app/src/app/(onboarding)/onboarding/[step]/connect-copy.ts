/** What each connect step says (S4.2.4, S4.2.5, S4.6.2). Apart from the component, which runs in the browser. */
export const QUICKBOOKS_STEP = {
  provider: 'QuickBooks',
  why: 'So Nova can read your books: your cash, your spending and your profit and loss.',
  reads: [
    'Your accounts, vendors and customers',
    'Up to 24 months of transactions',
    'Your profit and loss and balance sheet, to check Nova’s figures against',
  ],
} as const;

export const STRIPE_STEP = {
  provider: 'Stripe',
  why: 'So Nova can show your MRR and your customers. This is your own Stripe, where your customers pay you.',
  reads: ['Customers and subscriptions', 'Invoices, payments and refunds', 'Payouts to your bank'],
} as const;
