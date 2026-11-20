// Cash Forecast: the next 13 weeks, built bottom-up from invoices, subscriptions and scheduled bills.
// Cash at each week's end and the weekly flows are two small charts on one axis each, never one chart with two.
import { Bar, BarChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import clsx from 'clsx';
import { Send } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { PAYABLES, RECEIVABLES } from '@/data/company';
import { money, pct } from '@/engine/format';
import { EXPECTED_COLLECTIONS, FORECAST, OPEN_INVOICES, TIGHTEST_WEEK } from '@/engine/forecast13';
import { MathReveal, PageHeader, StatusChip } from '@/components/ui';
import { useApp } from '@/state/app';
import { usePageBriefing } from '@/nova/usePageBriefing';

const late = (d: number) => (d === 0 ? 'Not due yet' : `${d} days late`);
const TICK = { fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' };

function WeekTip({ w }: { w: (typeof FORECAST)[number] }) {
  return (
    <div className="max-w-[300px] rounded-card border border-rule-2 bg-paper-2 px-sm py-xs text-sm">
      <div className="text-xs text-muted">Week of {w.label}</div>
      <div className="mt-2xs space-y-3xs">
        {w.inItems.map((i) => (
          <div key={i.name} className="flex justify-between gap-sm text-ink-2">
            <span>{i.name}</span>
            <span className="num text-ok">+{money(i.amount, { compact: true })}</span>
          </div>
        ))}
        {w.outItems.map((i) => (
          <div key={i.name} className="flex justify-between gap-sm text-ink-2">
            <span>{i.name}</span>
            <span className="num text-ink">−{money(i.amount, { compact: true })}</span>
          </div>
        ))}
      </div>
      <div className="mt-xs flex justify-between border-t border-rule pt-2xs font-medium text-ink">
        <span>Cash at week end</span>
        <span className="num">{money(w.closing, { compact: true })}</span>
      </div>
    </div>
  );
}

export default function Forecast() {
  const toast = useApp((s) => s.toast);
  const start = FORECAST[0].opening;
  const end = FORECAST[FORECAST.length - 1].closing;
  const data = FORECAST.map((w) => ({ label: w.label, in: w.moneyIn, out: -w.moneyOut, closing: w.closing, w }));
  const harbor = RECEIVABLES[0];
  const payroll = PAYABLES.filter((p) => p.vendor.startsWith('Payroll'));

  usePageBriefing('forecast', [
    {
      anchor: 'fc-chart',
      title: 'Next 13 weeks',
      text: `Week by week, we go from ${money(start, { compact: true })} to about ${money(end, { compact: true })} by early February. No week gets close to empty; we're safe in the short term.`,
    },
    {
      anchor: 'fc-tight',
      title: 'The tightest week',
      mood: 'alert',
      text: `The week of ${TIGHTEST_WEEK.label} is the heaviest: payroll and the AWS annual prepayment land together. It's expected, and we have plenty of cushion.`,
    },
    {
      anchor: 'fc-owed',
      title: 'Who owes us',
      text: `Customers owe us ${money(OPEN_INVOICES, { compact: true })}. ${harbor.customer} is ${harbor.daysOverdue} days late on ${money(harbor.amount, { compact: true })}. A friendly nudge this week would help.`,
    },
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Cash Forecast"
        title="Will we be okay over the next three months?"
        sub="Built from real invoices, subscriptions and scheduled bills, not a trend line. This is the view your accountant would build by hand."
      />

      <div className="panels sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Cash at start (16 Nov)', money(start, { compact: true })],
          ['Cash in 13 weeks', money(end, { compact: true })],
          ['Customers owe us', money(OPEN_INVOICES, { compact: true })],
          ['We expect to collect', money(EXPECTED_COLLECTIONS, { compact: true })],
        ].map(([l, v]) => (
          <div key={l} className="p-lg">
            <div className="label">{l}</div>
            <div className="num mt-xs text-3xl tracking-[-0.03em] text-ink">{v}</div>
          </div>
        ))}
      </div>

      <div data-nova="fc-chart" className="panels mt-xl lg:grid-cols-2">
        <section className="p-lg">
          <h2 className="text-lg">Cash at the end of each week</h2>
          <div className="mt-md h-[260px]" role="img" aria-label={`Cash at the end of each of the next 13 weeks, from ${money(start, { compact: true })} to ${money(end, { compact: true })}`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 10, right: 8, left: 4, bottom: 0 }}>
                <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: 'var(--color-rule)' }} interval={2} />
                <YAxis domain={[0, 'auto']} tickFormatter={(v) => money(v, { compact: true })} tick={TICK} tickLine={false} axisLine={false} width={62} />
                <Tooltip cursor={{ stroke: 'var(--color-rule-2)' }} content={({ active, payload }) => (active && payload?.length ? <WeekTip w={(payload[0].payload as { w: (typeof FORECAST)[number] }).w} /> : null)} />
                <Line type="monotone" dataKey="closing" stroke="var(--color-cool)" strokeWidth={2} dot={{ r: 2.5, fill: 'var(--color-cool)', strokeWidth: 0 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="p-lg">
          <div className="flex flex-wrap items-center justify-between gap-xs">
            <h2 className="text-lg">Money in and out each week</h2>
            <ul className="flex gap-md text-xs text-muted" aria-label="Chart key">
              <li className="flex items-center gap-2xs">
                <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-cool" />
                In
              </li>
              <li className="flex items-center gap-2xs">
                <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-rule-2" />
                Out
              </li>
            </ul>
          </div>
          <div className="mt-md h-[260px]" role="img" aria-label="Money in above the line and money out below it, for each of the next 13 weeks">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 8, left: 4, bottom: 0 }} stackOffset="sign">
                <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval={2} />
                <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={TICK} tickLine={false} axisLine={false} width={62} />
                <ReferenceLine y={0} stroke="var(--color-rule-2)" />
                <Tooltip cursor={{ fill: 'var(--color-paper-3)' }} content={({ active, payload }) => (active && payload?.length ? <WeekTip w={(payload[0].payload as { w: (typeof FORECAST)[number] }).w} /> : null)} />
                <Bar dataKey="in" stackId="f" fill="var(--color-cool)" radius={[2, 2, 0, 0]} maxBarSize={20} />
                <Bar dataKey="out" stackId="f" fill="var(--color-rule-2)" radius={[0, 0, 2, 2]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <div className="mt-sm">
        <MathReveal lines={['Each week: closing cash = opening cash + money in − money out', 'Money in = card subscriptions (Stripe) + invoices × chance they pay that week', 'Money out = payroll runs + scheduled bills + weekly running costs']} />
      </div>

      <section data-nova="fc-tight" className="mt-xl flex flex-wrap items-start gap-md rounded-card bg-paper-3 p-lg">
        <StatusChip tone="warn">Heaviest week</StatusChip>
        <p className="min-w-0 flex-1 text-lg leading-snug text-ink">
          Week of {TIGHTEST_WEEK.label}: a payroll run and the AWS annual prepayment land together. <span className="tabular">{money(TIGHTEST_WEEK.moneyOut, { compact: true })}</span> goes out while{' '}
          <span className="tabular">{money(TIGHTEST_WEEK.moneyIn, { compact: true })}</span> comes in. We still end the week with <span className="tabular">{money(TIGHTEST_WEEK.closing, { compact: true })}</span>, so no action is needed.
        </p>
      </section>

      <div className="mt-2xl grid gap-2xl xl:grid-cols-[1.25fr_1fr]">
        <section data-nova="fc-owed">
          <div className="flex flex-wrap items-end justify-between gap-sm">
            <div>
              <h2 className="text-2xl">Who owes us</h2>
              <div className="text-sm text-muted">Accounts receivable</div>
            </div>
            <button type="button" className="btn btn-sm whitespace-nowrap" onClick={() => toast(`Sent the overdue list to ${BRAND.accountant}. She’ll handle Quill’s formal notice.`)}>
              <Send size={14} aria-hidden="true" /> Send overdue to accountant
            </button>
          </div>
          <table className="table mt-md">
            <thead>
              <tr>
                <th>Customer</th>
                <th className="text-right">Amount</th>
                <th>Status</th>
                <th className="hidden text-right sm:table-cell">Expected</th>
              </tr>
            </thead>
            <tbody>
              {RECEIVABLES.map((r) => (
                <tr key={r.customer}>
                  <td>
                    <div className="font-medium text-ink">{r.customer}</div>
                    <div className="text-xs text-muted">{r.note}</div>
                  </td>
                  <td className="num whitespace-nowrap text-right text-ink">{money(r.amount)}</td>
                  <td className="min-w-[140px]">
                    <div className="flex justify-between gap-xs text-xs">
                      <span className={clsx(r.daysOverdue > 45 ? 'text-bad' : r.daysOverdue > 0 ? 'text-warn' : 'text-muted')}>{late(r.daysOverdue)}</span>
                      <span className="tabular text-muted">{pct(r.likelihood, 0)} likely</span>
                    </div>
                    <div className="mt-2xs h-1 overflow-hidden rounded-full bg-paper-3">
                      <div className={clsx('h-full w-full origin-left rounded-full', r.likelihood > 0.8 ? 'bg-ok' : r.likelihood > 0.5 ? 'bg-warn' : 'bg-bad')} style={{ transform: `scaleX(${r.likelihood})` }} />
                    </div>
                  </td>
                  <td className="num hidden whitespace-nowrap text-right text-muted sm:table-cell">wk {r.expectedWeek}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h2 className="text-2xl">What we owe</h2>
          <div className="text-sm text-muted">Scheduled payments</div>
          <table className="table mt-md">
            <thead>
              <tr>
                <th>To</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {PAYABLES.filter((p) => !p.vendor.startsWith('Payroll')).map((p) => (
                <tr key={p.vendor}>
                  <td>
                    <div className="font-medium text-ink">{p.vendor}</div>
                    <div className="text-xs text-muted">
                      {p.kind}, week of {FORECAST[p.week - 1].label}
                    </div>
                  </td>
                  <td className="num whitespace-nowrap text-right text-ink">{money(p.amount)}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <div className="font-medium text-ink">Payroll</div>
                  <div className="text-xs text-muted">Twice a month, {payroll.length} runs in this window</div>
                </td>
                <td className="num whitespace-nowrap text-right text-ink">{money(payroll.reduce((a, p) => a + p.amount, 0))}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
