import { MONTH_PROGRESS } from '@/config/brand';
import { NOVEMBER_BUDGET, RECEIVABLES } from './company';
import { money, pct } from '@/engine/format';
import { SNAP } from '@/engine/metrics';
import { BASE } from '@/engine/projection';
import { TIGHTEST_WEEK } from '@/engine/forecast13';

export type Urgency = 'now' | 'week' | 'fyi';

export interface Alert {
  id: string;
  urgency: Urgency;
  title: string;
  what: string;
  why: string;
  suggestion: string;
  source: string;
  ask?: string; // question to hand to Nova
  accountant?: boolean; // best handled by the human finance team
  to?: string;
}

const mk = NOVEMBER_BUDGET.find((b) => b.category === 'marketing')!;
const sw = NOVEMBER_BUDGET.find((b) => b.category === 'software')!;
const harbor = RECEIVABLES.find((r) => r.customer === 'Harbor Logistics')!;
const quill = RECEIVABLES.find((r) => r.customer === 'Quill Analytics')!;

export const ALERTS: Alert[] = [
  {
    id: 'mkt-pace',
    urgency: 'now',
    title: 'Marketing has used most of November’s budget',
    what: `${money(mk.spent)} of ${money(mk.budget)} spent (${pct(mk.spent / mk.budget, 0)}) with only ${pct(MONTH_PROGRESS, 0)} of the month gone.`,
    why: `At this pace marketing ends the month about ${money(mk.spent / MONTH_PROGRESS - mk.budget, { compact: true })} over budget, roughly 3 days of runway gone each time it happens.`,
    suggestion: 'Hold new ad spend until December 1; the SaaStr deposit was a one-off, so the rest of the month can stay light.',
    source: 'Budget vs. card spend (Brex)',
    ask: 'Where is our money going?',
  },
  {
    id: 'harbor',
    urgency: 'now',
    title: `${harbor.customer} is ${harbor.daysOverdue} days late on ${money(harbor.amount)}`,
    what: 'Their annual invoice was due in early October. They paid 28 days late last year too.',
    why: 'It’s our largest open invoice: a quarter of everything customers owe us.',
    suggestion: 'Send a friendly nudge from the founder today; offer card payment to make it easy.',
    source: 'QuickBooks invoices',
    accountant: true,
  },
  {
    id: 'tools',
    urgency: 'week',
    title: 'Three new software tools started this month',
    what: `Software is at ${money(sw.spent)} of ${money(sw.budget)} already. Two of the new tools overlap with ones we pay for.`,
    why: 'Small subscriptions add up quietly; this line grew 52% this year.',
    suggestion: 'Cancel the overlapping note-taker and the second analytics tool (~$1,140/month).',
    source: 'Card feed',
    ask: 'How could we cut costs without layoffs?',
  },
  {
    id: 'burn-multiple',
    urgency: 'week',
    title: `We spend $${SNAP.burnMultiple.toFixed(2)} for every new $1 of yearly revenue`,
    what: `Over the last 3 months we lost ${money(SNAP.netBurn3, { compact: true })} and added ${money(SNAP.netNewArr3, { compact: true })} of yearly revenue.`,
    why: 'Investors call this the “burn multiple”. Under 2 is efficient; we’re a bit above.',
    suggestion: 'Put next quarter’s new spend behind things that directly grow revenue.',
    source: 'Math engine',
    ask: 'Are we default alive?',
    to: '/health',
  },
  {
    id: 'quill',
    urgency: 'week',
    title: `${quill.customer} hasn’t paid in ${quill.daysOverdue} days`,
    what: `${money(quill.amount)} outstanding; two reminders unanswered.`,
    why: 'After 60 days, the chance of getting paid drops fast.',
    suggestion: `Ask ${'Priya'} to send a formal past-due notice and pause their account at 75 days.`,
    source: 'QuickBooks invoices',
    accountant: true,
  },
  {
    id: 'aws',
    urgency: 'fyi',
    title: `Big bill ahead: AWS annual prepayment in week of ${TIGHTEST_WEEK.label}`,
    what: '$21,600 for reserved servers. It saves $2,400 a month, but lands in one go.',
    why: 'That week has the biggest gap between money in and out in the next 13 weeks. Cash is fine, just expected.',
    suggestion: 'No action needed. I’ll remind you two days before.',
    source: '13-week forecast',
    to: '/forecast',
  },
  {
    id: 'categorize',
    urgency: 'fyi',
    title: '7 transactions need a category',
    what: 'Mostly travel and a new vendor (“Northwind Labs”).',
    why: 'Uncategorised spend makes the monthly numbers a little less accurate.',
    suggestion: 'I’ve pre-filled my best guesses; your accountant can confirm in one click.',
    source: 'Bank feed (Plaid)',
    accountant: true,
  },
  {
    id: 'runway-line',
    urgency: 'fyi',
    title: `Runway is ${BASE.runway.toFixed(1)} months, comfortably above 12`,
    what: `Money runs out around ${BASE.cashOutLabel} if nothing changes.`,
    why: 'Above 12 months you can raise on your own timeline.',
    suggestion: 'Plan to start investor conversations around next summer.',
    source: 'Math engine',
    ask: 'When should we start raising?',
  },
];
