'use client';

import { useState, type ReactNode } from 'react';
import {
  CountUp,
  Label,
  MathReveal,
  MiniProjection,
  Modal,
  ModeToggle,
  PageHeader,
  Panel,
  RunwayChart,
  RunwayWaterfall,
  Segmented,
  Sparkline,
  StatusChip,
  cents,
  dayLong,
  monthLong,
  type Case,
  type CashPoint,
} from '@stratiq/ui/nova';

const COLOURS = [
  ['paper', 'The page'],
  ['paper-2', 'A panel'],
  ['paper-3', 'A well'],
  ['ink', 'Words'],
  ['ink-2', 'Second words'],
  ['muted', 'Quiet words'],
  ['rule', 'Hairline'],
  ['rule-2', 'Stronger hairline'],
  ['accent', "Nova's orb blue: the brand"],
  ['cool', 'An instrument (charts, readings)'],
  ['warn', 'Worth a look'],
  ['ok', 'Up, fine'],
  ['bad', 'Down, a problem'],
] as const;

const TYPE = [
  ['reading', 'text-reading', 'One big reading per screen'],
  ['3xl', 'text-3xl', 'Page heading'],
  ['2xl', 'text-2xl', 'Section heading'],
  ['xl', 'text-xl', 'Panel heading'],
  ['lg', 'text-lg', 'Lead line'],
  ['md', 'text-md', 'Body text'],
  ['sm', 'text-sm', 'Small text'],
  ['xs', 'text-xs', 'Captions and labels'],
] as const;

function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="mb-2xl">
      <h2 className="text-2xl">{title}</h2>
      {sub && <p className="mt-2xs text-md text-muted">{sub}</p>}
      <div className="mt-lg">{children}</div>
    </section>
  );
}

export function NovaGallery({
  asOf,
  company,
  history,
  paths,
  cashOut,
  cash,
  mrr,
}: {
  asOf: string;
  company: string;
  history: CashPoint[];
  paths: Record<Case, CashPoint[]>;
  cashOut: string | null;
  cash: number | null;
  mrr: number[];
}) {
  const [selected, setSelected] = useState<Case>('base');
  const [open, setOpen] = useState(false);
  return (
    <main className="container py-2xl">
      <PageHeader
        title="Nova's look"
        sub={`The design system the app is built from (S2.2.2). Charts show the practice run: ${company}, as of ${dayLong(asOf)}.`}
        right={
          <div className="flex items-center gap-sm">
            <span className="text-sm text-muted">Paper or Graphite</span>
            <ModeToggle />
          </div>
        }
      />

      <Section
        title="Colours"
        sub="Every colour is a token; the tokens swap between Paper (light) and Graphite (dark)."
      >
        <div className="panels grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {COLOURS.map(([name, use]) => (
            <div key={name} className="p-md">
              <div
                className="h-12 rounded-chip border border-rule"
                style={{ background: `var(--color-${name})` }}
              />
              <div className="mt-xs text-sm text-ink">{name}</div>
              <div className="text-xs text-muted">{use}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type" sub="Host Grotesk for words; Atkinson Hyperlegible Mono for figures.">
        <div className="panel divide-y divide-rule">
          {TYPE.map(([size, cls, use]) => (
            <div key={size} className="flex flex-wrap items-baseline justify-between gap-md p-md">
              <span className={size === 'reading' ? `${cls} num font-mono` : cls}>
                {size === 'reading' ? cents(cash) : use}
              </span>
              <span className="text-xs text-muted">text-{size}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Base pieces">
        <div className="grid gap-lg md:grid-cols-2">
          <Panel className="space-y-md p-lg">
            <Label>Buttons</Label>
            <div className="flex flex-wrap gap-sm">
              <button type="button" className="btn btn-primary">
                Ask Nova
              </button>
              <button type="button" className="btn">
                Send to my accountant
              </button>
              <button type="button" className="btn btn-quiet">
                Mark reviewed
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
                Open a dialog
              </button>
            </div>
            <Label>Chips</Label>
            <div className="flex flex-wrap gap-xs">
              <StatusChip>As of {dayLong(asOf)}</StatusChip>
              <StatusChip tone="arc">QuickBooks · 14 rows</StatusChip>
              <StatusChip tone="gain">Fine</StatusChip>
              <StatusChip tone="warn">Estimated</StatusChip>
              <StatusChip tone="risk">Needs you</StatusChip>
              <StatusChip tone="person">You told me</StatusChip>
            </div>
            <Label>A field</Label>
            <input
              className="field w-full"
              placeholder="Ask Nova about your numbers…"
              aria-label="Ask Nova"
            />
            <Label>A choice</Label>
            <Segmented
              label="Scenario"
              value={selected}
              onChange={setSelected}
              options={[
                { id: 'base', label: 'Base' },
                { id: 'best', label: 'Best' },
                { id: 'worst', label: 'Worst' },
              ]}
            />
          </Panel>
          <Panel className="space-y-md p-lg">
            <Label>A reading</Label>
            <div className="reading num font-mono text-reading-s">
              <CountUp value={cash ?? 0} format={(n) => cents(n)} />
            </div>
            <p className="text-md text-ink-2">Cash at the end of October 2026.</p>
            <div className="flex items-center gap-sm">
              <Sparkline data={mrr} />
              <span className="text-sm text-muted">MRR, 25 months</span>
            </div>
            <MathReveal
              lines={[
                'Cash at month end = the balance of every bank account on 31 Oct 2026',
                'From the practice run (rules 2026.11.29-1)',
              ]}
            />
          </Panel>
        </div>
      </Section>

      <Section
        title="Runway chart"
        sub={`Cash history flowing into the 24-month forecast.${cashOut ? ` On the base case, cash runs out in ${monthLong(cashOut)}.` : ''}`}
      >
        <Panel className="p-lg">
          <RunwayChart
            history={history}
            paths={paths}
            selected={selected}
            cashOut={selected === 'base' ? cashOut : null}
          />
        </Panel>
      </Section>

      <div className="grid gap-lg md:grid-cols-2">
        <Section title="Mini projection">
          <Panel className="p-lg">
            <MiniProjection base={paths.base} alt={paths.worst} altLabel="Worst case" />
          </Panel>
        </Section>
        <Section
          title="Runway waterfall"
          sub="Illustration only: the Decision Lab feeds it from the run (S2.6.15)."
        >
          <Panel className="p-lg">
            <RunwayWaterfall
              caption="Months of money left, one change at a time. Green adds months, red costs them."
              bars={[
                { label: 'Today', from: 0, to: 1300, kind: 'total', text: '13.0' },
                { label: 'Hire 2', from: 1300, to: 1000, kind: 'down', text: '−3.0' },
                { label: 'Cut tools', from: 1000, to: 1100, kind: 'up', text: '+1.0' },
                { label: 'Result', from: 0, to: 1100, kind: 'total', text: '11.0' },
              ]}
            />
          </Panel>
        </Section>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="A dialog">
        <p className="text-md text-ink-2">Dialogs close with Esc, the close button, or a click outside.</p>
      </Modal>
    </main>
  );
}
