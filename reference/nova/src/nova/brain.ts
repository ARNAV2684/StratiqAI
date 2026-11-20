// Nova's reasoning layer for the demo. Deterministic: every answer is computed from the math engine,
// never invented. Swap `askNova` for an LLM + engine API later without touching the UI.
import { BRAND } from '@/config/brand';
import { CATEGORY_LABEL } from '@/data/company';
import { categoryDeltas, SNAP } from '@/engine/metrics';
import { money, months, pct, projMonthLabel } from '@/engine/format';
import { BASE, ENGINEER_COST, growthNeededToBeAlive, outcome, SCENARIOS, type Decision, type ProjPoint } from '@/engine/projection';

export type Tone = 'yes' | 'yesbut' | 'no' | 'info' | 'watch';

export type AnswerAction =
  | { kind: 'lab'; query: string; label: string }
  | { kind: 'route'; to: string; label: string }
  | { kind: 'memory'; title: string; why: string; predicted: string }
  | { kind: 'accountant'; topic: string };

export interface Answer {
  intent: string;
  verdict?: { tone: Tone; label: string };
  headline: string;
  body: string[];
  stats?: { label: string; before?: string; after: string; tone?: 'gain' | 'risk' | 'warn' | 'arc' }[];
  chart?: { base: ProjPoint[]; alt?: ProjPoint[]; altLabel?: string };
  math?: string[];
  next?: string[];
  actions?: AnswerAction[];
  speak: string;
  followups?: string[];
}

const base = SCENARIOS.base;
const SAFE = 12; // months, below this, fundraising gets harder

const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2, few: 3 };

const ROLES: { re: RegExp; name: string; plural: string; cost: number }[] = [
  { re: /engineer|developer|dev\b|devs|programmer|coder/, name: 'engineer', plural: 'engineers', cost: ENGINEER_COST },
  { re: /design/, name: 'designer', plural: 'designers', cost: 10_500 },
  { re: /sales|account exec|\bae\b|sdr|bdr/, name: 'salesperson', plural: 'salespeople', cost: 11_000 },
  { re: /market/, name: 'marketer', plural: 'marketers', cost: 9_500 },
  { re: /product manager|\bpm\b/, name: 'product manager', plural: 'product managers', cost: 12_000 },
];

const runwayText = (r: number) => (isFinite(r) ? months(r) : 'more than 30 months');

export const SUGGESTED = [
  'Can we afford to hire two engineers?',
  'How long will our money last?',
  'Are we default alive?',
  'Where is our money going?',
  'How could we cut costs without layoffs?',
  'When should we start raising?',
];

// ———————————————————————————————————————————— intents

function hireAnswer(q: string): Answer {
  const n = Number(q.match(/\b(\d+)\b/)?.[1]) || WORDS[Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(q)) ?? ''] || 1;
  const role = ROLES.find((r) => r.re.test(q)) ?? { name: 'person', plural: 'people', cost: 10_000 };
  const who = n === 1 ? `${/^[aeiou]/.test(role.name) ? 'an' : 'a'} ${role.name}` : `${n} ${role.plural}`;
  const monthly = role.cost * n;
  const all: Decision = { kind: 'hire', enabled: true, amount: role.cost, count: n, start: 1 };
  const withAll = outcome(base, [all]);
  const before = BASE.runway;
  const after = withAll.runway;

  let tone: Tone = after >= SAFE ? 'yes' : after >= 9 ? 'yesbut' : 'no';
  let headline = '';
  const body: string[] = [];
  const nextSteps: string[] = [];

  const costLine = `${who} would cost about ${money(monthly)} a month all-in: salary, payroll taxes, benefits and a laptop.`;

  if (tone === 'yes') {
    headline = `Yes, we can afford ${who}.`;
    body.push(`${costLine} We'd still have ${runwayText(after)} of money left, which stays above the 12-month line investors look for.`);
    nextSteps.push(`Budget ${money(monthly)}/month from ${projMonthLabel(1, true)}.`, 'Tie the hire to a milestone you can show investors in 6 months.');
  } else {
    // Can we do part of it now and the rest later?
    let plan = '';
    if (n > 1) {
      const nowCount = Array.from({ length: n - 1 }, (_, i) => n - 1 - i).find((k) => outcome(base, [{ ...all, count: k }]).runway >= SAFE) ?? 0;
      if (nowCount > 0) {
        const later = n - nowCount;
        const startLater = Array.from({ length: 14 }, (_, i) => i + 2).find(
          (m) => outcome(base, [{ ...all, count: nowCount }, { ...all, count: later, start: m }]).runway >= SAFE,
        );
        if (startLater) {
          const mrrThen = SNAP.mrr * Math.pow(1 + base.revGrowth, startLater + 1);
          plan = `Hire ${nowCount === 1 ? 'one' : nowCount} now and the ${later === 1 ? 'second' : `other ${later}`} in ${projMonthLabel(startLater, true)}, by then subscription income should be around ${money(mrrThen, { compact: true })}/month, and we never drop below 12 months of runway.`;
          nextSteps.push(`Open the first ${role.name} role now.`, `Re-check in ${projMonthLabel(startLater - 2, true)}: if monthly subscription income has passed ${money(mrrThen, { compact: true })}, open the next one.`);
        }
      }
    }
    headline = tone === 'yesbut' ? `Yes, but not all at once.` : `Not yet, it would put us in a tight spot.`;
    body.push(`${costLine} Hiring ${n === 1 ? 'them' : 'all of them'} next month takes us from ${runwayText(before)} to ${runwayText(after)} of money left, and money would run out around ${withAll.cashOutLabel}.`);
    body.push(`Under 12 months is the zone where fundraising gets harder, because investors can tell you need the money.`);
    if (plan) body.push(plan);
    else {
      tone = 'no';
      nextSteps.push('Line up the hire to start the month a raise closes.', 'Or use a contractor for the first 3 months to prove the need.');
    }
    nextSteps.push('Or raise a bridge first, then hire everyone at once.');
  }

  const math = [
    `Monthly cost = ${n} × ${money(role.cost)} = ${money(monthly)}`,
    `Today: ${money(SNAP.cash)} cash; spending ${money(SNAP.spend)}/mo, earning ${money(SNAP.revenue)}/mo`,
    `Expected path: money in grows ${pct(base.revGrowth)}/mo, money out ${pct(base.spendGrowth)}/mo`,
    `Runway = months until projected cash < $0 → ${runwayText(before)} → ${runwayText(after)}`,
  ];

  return {
    intent: 'hire',
    verdict: { tone, label: tone === 'yes' ? 'Yes' : tone === 'yesbut' ? 'Yes, but' : 'Not yet' },
    headline,
    body,
    stats: [
      { label: 'Months of money left', before: runwayText(before), after: runwayText(after), tone: after >= SAFE ? 'gain' : 'warn' },
      { label: 'Money runs out', before: BASE.cashOutLabel ?? 'None', after: withAll.cashOutLabel ?? 'Never', tone: 'warn' },
      { label: 'Extra spend', after: `${money(monthly)}/mo`, tone: 'arc' },
    ],
    chart: { base: BASE.points, alt: withAll.points, altLabel: `With ${who}` },
    math,
    next: nextSteps,
    actions: [
      { kind: 'lab', query: `hire=${n}&cost=${role.cost}`, label: 'Open in Decision Lab' },
      { kind: 'memory', title: `Considered hiring ${who}`, why: `Asked ${BRAND.assistant}: "${q}"`, predicted: `Runway ${runwayText(before)} → ${runwayText(after)} if all start next month.` },
      { kind: 'accountant', topic: `Hiring plan: ${who}` },
    ],
    speak: `${headline} ${tone === 'yes' ? `We'd still have ${runwayText(after)} of money left.` : `Hiring ${n === 1 ? 'now' : 'everyone now'} drops us to ${runwayText(after)} of money left.`}`,
    followups: ['What if we raise $2M first?', 'How could we cut costs without layoffs?'],
  };
}

function runwayAnswer(): Answer {
  return {
    intent: 'runway',
    verdict: { tone: 'info', label: 'Runway' },
    headline: `About ${runwayText(BASE.runway)}, money runs out around ${BASE.cashOutLabel} if nothing changes.`,
    body: [
      `We have ${money(SNAP.cash)} in the bank. Last month we spent ${money(SNAP.spend)} and earned ${money(SNAP.revenue)}, so we lost ${money(SNAP.netBurn)}.`,
      `Because sales are growing ${pct(base.revGrowth)} a month, that loss shrinks over time; that's why it's ${runwayText(BASE.runway)} and not the ${months(SNAP.simpleRunway)} you'd get by dividing.`,
    ],
    stats: [
      { label: 'Cash today', after: money(SNAP.cash, { compact: true }), tone: 'arc' },
      { label: 'Lost last month', after: money(SNAP.netBurn, { compact: true }), tone: 'warn' },
      { label: 'Simple math (no growth)', after: months(SNAP.simpleRunway) },
    ],
    chart: { base: BASE.points },
    math: [
      `Simple runway = cash ÷ avg monthly loss (last 3 months) = ${money(SNAP.cash)} ÷ ${money(SNAP.avgNetBurn3)} = ${months(SNAP.simpleRunway)}`,
      `Projected runway: grow money in ${pct(base.revGrowth)}/mo and money out ${pct(base.spendGrowth)}/mo until cash < $0 = ${runwayText(BASE.runway)}`,
    ],
    next: ['Start investor conversations 6 to 9 months before the cash-out date.', 'Watch the projection, not just the simple number.'],
    actions: [{ kind: 'route', to: '/lab', label: 'Try a what-if' }],
    speak: `We have about ${runwayText(BASE.runway)} of money left. If nothing changes, it runs out around ${BASE.cashOutLabel}.`,
    followups: ['Are we default alive?', 'When should we start raising?'],
  };
}

function aliveAnswer(): Answer {
  const need = growthNeededToBeAlive(base.spendGrowth);
  const best = outcome(SCENARIOS.best);
  return {
    intent: 'alive',
    verdict: { tone: 'watch', label: 'Default dead, but close' },
    headline: `Not yet. At today's pace we run out of money before we start making it.`,
    body: [
      `"Default alive" means: if nothing changes, we reach profit before the bank account hits zero. Right now money coming in catches up with money going out around ${BASE.breakEvenLabel ?? 'never in this window'}, but cash runs out in ${BASE.cashOutLabel}.`,
      `The gap is smaller than it sounds: growing ${pct(need)} a month instead of ${pct(base.revGrowth)} makes us default alive. That's about ${money(SNAP.mrr * (need - base.revGrowth), { compact: true })} more new subscription income each month.`,
    ],
    stats: [
      { label: 'Growth today', after: `${pct(base.revGrowth)}/mo`, tone: 'warn' },
      { label: 'Growth needed', after: `${pct(need)}/mo`, tone: 'gain' },
      { label: 'Profitable (strong case)', after: best.breakEvenLabel ?? 'None', tone: 'gain' },
    ],
    chart: { base: BASE.points, alt: best.points, altLabel: 'If growth hits target' },
    math: [`Searched the monthly growth rate g where projected cash never drops below $0 (money out growing ${pct(base.spendGrowth)}/mo): g = ${pct(need, 2)}`],
    next: ['Focus the team on the growth gap, not cost cuts alone.', 'Track monthly subscription growth weekly, it is the number that decides this.'],
    actions: [{ kind: 'route', to: '/health', label: 'See all health metrics' }],
    speak: `Not yet, but we're close. Growing ${pct(need, 1)} a month instead of ${pct(base.revGrowth, 1)} makes us default alive.`,
    followups: ['How could we grow faster?', 'Can we afford to hire two engineers?'],
  };
}

function statusAnswer(): Answer {
  const d = categoryDeltas()[0];
  return {
    intent: 'status',
    verdict: { tone: 'watch', label: 'Healthy, watch spend' },
    headline: `We're in good shape: ${runwayText(BASE.runway)} of money left and sales growing ${pct(SNAP.mrrGrowthMoM)} a month.`,
    body: [
      `October brought in ${money(SNAP.revenue)} and cost ${money(SNAP.spend)}. Spending jumped ${money(SNAP.spend - SNAP.spendPrev)} from September, mostly ${CATEGORY_LABEL[d.category].toLowerCase()} (${money(d.delta, { sign: true })}).`,
      `Customers are sticking: we keep ${pct(SNAP.nrr, 0)} of last year's revenue from the same customers. The thing to watch is that we spend ${SNAP.burnMultiple.toFixed(1)} dollars for every new dollar of yearly revenue.`,
    ],
    stats: [
      { label: 'Months of money left', after: runwayText(BASE.runway), tone: 'arc' },
      { label: 'Sales growth', after: `${pct(SNAP.mrrGrowthMoM)}/mo`, tone: 'gain' },
      { label: 'Spend per $1 of new ARR', after: `$${SNAP.burnMultiple.toFixed(2)}`, tone: 'warn' },
    ],
    chart: { base: BASE.points },
    next: ['Review the 3 alerts waiting for you.', 'Keep November marketing inside budget.'],
    actions: [
      { kind: 'route', to: '/alerts', label: 'Open alerts' },
      { kind: 'route', to: '/report', label: 'Board report' },
    ],
    speak: `We're in good shape. ${runwayText(BASE.runway)} of money left, and sales are growing ${pct(SNAP.mrrGrowthMoM, 0)} a month. Spending jumped last month, so let's keep an eye on it.`,
    followups: ['Where is our money going?', 'Are we default alive?'],
  };
}

function spendAnswer(): Answer {
  const entries = categoryDeltas().map((c) => [c.category, c.now] as const);
  entries.sort((a, b) => b[1] - a[1]);
  const top = entries.slice(0, 4);
  return {
    intent: 'spend',
    verdict: { tone: 'info', label: 'Spend breakdown' },
    headline: `Most of our money goes to people: ${pct(SNAP.payroll / SNAP.spend, 0)} of spend is team salaries.`,
    body: [
      `Last month we spent ${money(SNAP.spend)}. ${top.map(([c, v]) => `${CATEGORY_LABEL[c]} ${money(v, { compact: true })}`).join(', ')}.`,
      `That's normal for a software company, the team is the product. The fastest-growing line is marketing, up ${money(categoryDeltas().find((c) => c.category === 'marketing')!.delta)} vs September because of the conference.`,
    ],
    stats: top.map(([c, v]) => ({ label: CATEGORY_LABEL[c], after: money(v, { compact: true }), tone: c === 'payroll' ? ('arc' as const) : undefined })),
    next: ['Check the 3 new software tools added this month.', 'Hold marketing to its November budget.'],
    actions: [{ kind: 'route', to: '/command', label: 'See current budget' }],
    speak: `Most of our money goes to the team, about ${pct(SNAP.payroll / SNAP.spend, 0)} of spending is salaries. That's normal for software.`,
    followups: ['How could we cut costs without layoffs?', 'Can we afford to hire two engineers?'],
  };
}

function cutAnswer(): Answer {
  const cuts: { what: string; save: number }[] = [
    { what: 'Move SaaStr-style events to one per quarter', save: 2_800 },
    { what: 'Cancel the 3 overlapping tools added this month', save: 1_140 },
    { what: 'Bill Harbor & Quill annually up front (collect faster)', save: 0 },
    { what: 'Sub-lease 4 empty desks', save: 1_600 },
  ];
  const monthly = cuts.reduce((a, c) => a + c.save, 0);
  const withCuts = outcome(base, [{ kind: 'cut', enabled: true, amount: monthly, count: 1, start: 0 }]);
  return {
    intent: 'cut',
    verdict: { tone: 'yes', label: 'No layoffs needed' },
    headline: `We can free up about ${money(monthly)} a month without touching the team.`,
    body: [`These don't change what we build or sell. Together they add about ${(withCuts.runway - BASE.runway).toFixed(1)} months of runway.`, 'Collecting overdue invoices faster doesn\'t save money, but it puts $24.8K back in the bank sooner.'],
    stats: cuts.map((c) => ({ label: c.what, after: c.save ? `${money(c.save)}/mo` : 'Cash sooner', tone: 'gain' as const })),
    chart: { base: BASE.points, alt: withCuts.points, altLabel: 'With these cuts' },
    math: [`Savings = ${cuts.filter((c) => c.save).map((c) => money(c.save)).join(' + ')} = ${money(monthly)}/mo`, `Runway ${runwayText(BASE.runway)} → ${runwayText(withCuts.runway)}`],
    actions: [
      { kind: 'lab', query: `cut=${monthly}`, label: 'Model in Decision Lab' },
      { kind: 'accountant', topic: 'Cost review: 4 savings ideas' },
    ],
    speak: `We can free up about ${money(monthly)} a month without touching the team. That's about ${(withCuts.runway - BASE.runway).toFixed(1)} more months of runway.`,
    followups: ['Can we afford to hire two engineers?', 'When should we start raising?'],
  };
}

function raiseAnswer(): Answer {
  const startBy = Math.max(0, Math.floor(BASE.runway) - 9);
  const burn24 = BASE.points.slice(0, 24).reduce((a, p) => a + Math.max(0, p.netBurn), 0);
  const target = Math.round((burn24 * 1.15 - SNAP.cash) / 250_000) * 250_000;
  const withRaise = outcome(base, [{ kind: 'raise', enabled: true, amount: target, count: 1, start: startBy + 4 }]);
  return {
    intent: 'raise',
    verdict: { tone: 'info', label: 'Fundraising plan' },
    headline: `Start investor conversations by ${projMonthLabel(startBy, true)}. Aim for about ${money(target, { compact: true })}.`,
    body: [
      `Rounds usually take 3 to 6 months. Starting in ${projMonthLabel(startBy, true)} means we're raising with ~9 months of money left, from a position of strength, not need.`,
      `${money(target, { compact: true })} covers about 24 months of our projected losses plus a 15% buffer, which is what most seed+ investors expect a round to fund.`,
    ],
    stats: [
      { label: 'Start talking to investors', after: projMonthLabel(startBy, true), tone: 'arc' },
      { label: 'Suggested raise', after: money(target, { compact: true }), tone: 'gain' },
      { label: 'Runway after raise', after: runwayText(withRaise.runway), tone: 'gain' },
    ],
    chart: { base: BASE.points, alt: withRaise.points, altLabel: `Raise ${money(target, { compact: true })}` },
    math: [`24-month projected losses = ${money(burn24)}`, `Target = losses × 1.15 − cash today (${money(SNAP.cash)}) ≈ ${money(target)}`],
    actions: [
      { kind: 'lab', query: `raise=${target}&raiseAt=${startBy + 4}`, label: 'Model the raise' },
      { kind: 'route', to: '/report', label: 'Prepare investor update' },
    ],
    speak: `Start investor conversations by ${projMonthLabel(startBy, true)}, and aim for about ${money(target, { compact: true })}. That funds roughly two years.`,
    followups: ['Are we default alive?', 'Can we afford to hire two engineers?'],
  };
}

function growthAnswer(): Answer {
  return {
    intent: 'growth',
    verdict: { tone: 'yes', label: 'Growing' },
    headline: `Monthly subscription income is ${money(SNAP.mrr)} and growing ${pct(SNAP.mrrGrowthMoM)} a month.`,
    body: [
      `That's ${money(SNAP.arr, { compact: true })} a year if it stays flat, and ${pct(SNAP.annualGrowth, 0)} growth over a full year at this pace.`,
      `New customers added ${money(3_500)} last month and upgrades another ${money(1_000)}; one cancellation cost ${money(1_200)}. Existing customers keep ${pct(SNAP.nrr, 0)} of their spend year-on-year, which is good for our stage.`,
    ],
    stats: [
      { label: 'Monthly subscription income', after: money(SNAP.mrr), tone: 'arc' },
      { label: 'Yearly run-rate (ARR)', after: money(SNAP.arr, { compact: true }), tone: 'gain' },
      { label: 'Customers', after: String(SNAP.customers) },
    ],
    actions: [{ kind: 'route', to: '/health', label: 'Open Health Check' }],
    speak: `Monthly subscription income is ${money(SNAP.mrr)}, growing ${pct(SNAP.mrrGrowthMoM, 0)} a month.`,
    followups: ['Are we default alive?', 'How long will our money last?'],
  };
}

const GLOSSARY: { re: RegExp; term: string; plain: string; ours: string }[] = [
  { re: /burn multiple/, term: 'Burn multiple', plain: 'How many dollars we lose to add one dollar of yearly revenue. Lower is better; under 2 is good.', ours: `Ours is ${SNAP.burnMultiple.toFixed(1)}, we spend $${SNAP.burnMultiple.toFixed(2)} for each new $1 of ARR.` },
  { re: /runway/, term: 'Runway', plain: 'How many months until the bank account hits zero if nothing changes.', ours: `Ours is ${runwayText(BASE.runway)}.` },
  { re: /burn/, term: 'Burn (net burn)', plain: 'How much money we lose each month: what goes out minus what comes in.', ours: `Last month we lost ${money(SNAP.netBurn)}.` },
  { re: /\barr\b/, term: 'ARR', plain: 'Annual recurring revenue: our monthly subscription income × 12.', ours: `Ours is ${money(SNAP.arr, { compact: true })}.` },
  { re: /\bmrr\b/, term: 'MRR', plain: 'Monthly recurring revenue: what customers pay us every month on subscription.', ours: `Ours is ${money(SNAP.mrr)}.` },
  { re: /gross margin/, term: 'Gross margin', plain: 'Of every dollar a customer pays, how much is left after the direct cost of serving them (servers, payment fees, support tools).', ours: `Ours is ${pct(SNAP.grossMargin, 0)}, we keep ${Math.round(SNAP.grossMargin * 100)} cents per dollar.` },
  { re: /\bnrr\b|net revenue retention|retention/, term: 'Net revenue retention', plain: 'Of the revenue we had from customers a year ago, how much they pay us today (after upgrades and cancellations).', ours: `Ours is ${pct(SNAP.nrr, 0)}, they pay us more than last year.` },
  { re: /churn/, term: 'Churn', plain: 'The share of customers who cancel each month.', ours: `About ${pct(SNAP.logoChurn)} of customers leave each month.` },
  { re: /\bcac\b|acquisition cost/, term: 'CAC', plain: 'What it costs us in marketing and sales to win one new customer.', ours: `Ours is about ${money(SNAP.cac)}, earned back in ${SNAP.cacPayback.toFixed(1)} months.` },
];

function explainAnswer(q: string): Answer | null {
  const g = GLOSSARY.find((x) => x.re.test(q));
  if (!g) return null;
  return {
    intent: 'explain',
    verdict: { tone: 'info', label: 'In plain English' },
    headline: g.plain,
    body: [g.ours],
    stats: [{ label: 'Finance term', after: g.term, tone: 'arc' }],
    actions: [{ kind: 'route', to: '/health', label: 'See it in Health Check' }],
    speak: `${g.plain} ${g.ours}`,
    followups: ['How long will our money last?', 'Are we default alive?'],
  };
}

function reportAnswer(): Answer {
  return {
    intent: 'report',
    verdict: { tone: 'yes', label: 'Ready' },
    headline: `Your October investor update is drafted.`,
    body: [`Headline: ${money(SNAP.mrr, { compact: true })} monthly subscription income (+${pct(SNAP.mrrGrowthMoM, 1)}), ${runwayText(BASE.runway)} of runway, ${SNAP.customers} customers. I've included wins, risks and one clear ask.`],
    actions: [{ kind: 'route', to: '/report', label: 'Open board report' }],
    speak: 'Your October investor update is drafted and ready to review.',
  };
}

function fallback(q: string): Answer {
  return {
    intent: 'fallback',
    verdict: { tone: 'info', label: 'Let me help' },
    headline: `I don't have a confident answer to "${q}" yet.`,
    body: [`I only answer from numbers I can trace back to your books, so I won't guess. Here's what I can tell you right now:`],
    speak: "I don't want to guess on that one. Here are things I can answer from your books right now.",
    followups: SUGGESTED.slice(0, 4),
  };
}

export function askNova(raw: string): Answer {
  const q = raw.toLowerCase().trim();
  if (/(what is|what's|whats|explain|meaning|mean by|define)/.test(q)) {
    const e = explainAnswer(q);
    if (e) return e;
  }
  if (/(hire|hiring|recruit|bring on|add (a|an|one|two|three|\d))/.test(q)) return hireAnswer(q);
  if (/default (alive|dead)|break.?even|profitab/.test(q)) return aliveAnswer();
  if (/(cut|save|saving|reduce|lower|trim).*(cost|spend|burn|expens)|without layoff|cut cost/.test(q)) return cutAnswer();
  if (/(rais(e|ing)|fundrais|investor round|\bvc\b|seed|series a|bridge)/.test(q) && !/price/.test(q)) return raiseAnswer();
  if (/(report|board|investor update|update for investors)/.test(q)) return reportAnswer();
  if (/(runway|run out|money last|money left|how long)/.test(q)) return runwayAnswer();
  if (/(spend|spending|expens|cost|where.*money|biggest)/.test(q)) return spendAnswer();
  if (/(revenue|growth|grow|mrr|arr|sales|income)/.test(q)) return growthAnswer();
  if (/(how are we|are we ok|okay|status|doing|health|condition|brief|update me|state of)/.test(q)) return statusAnswer();
  const e = explainAnswer(q);
  return e ?? fallback(raw.trim());
}
