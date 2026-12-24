'use client';
/**
 * The chaptered demo (S2.7.2; Zeni 02–03, Nume): Connect → Your numbers → Ask Nova → Decide → Nova
 * remembers. It plays by itself, any chapter can be picked, it pauses while you point at it or move through
 * it with the keyboard, and under reduced motion it shows still frames and waits for you. Each frame is the
 * real piece from the app on the practice run, with a short note beside it.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  MetricTile,
  ReadingBooks,
  RunwayWaterfall,
  TrackRecordPanel,
  dayLong,
  monthCount,
  monthLong,
} from '@stratiq/ui/nova';
import { Check, ShieldCheck, useReducedMotion } from '@stratiq/ui/nova/kit';
import type { HomeFacts } from '@/lib/home-facts';

const STEP_MS = 7000;

function Connected({ name }: { name: string }) {
  return (
    <div className="flex items-center justify-between gap-sm border-b border-rule py-sm last:border-b-0">
      <span className="text-md text-ink">{name}</span>
      <span className="flex items-center gap-xs text-sm text-ok">
        <Check size={16} aria-hidden="true" /> Connected, read-only
      </span>
    </div>
  );
}

export function Chapters({ facts }: { facts: HomeFacts }) {
  const reduce = useReducedMotion();
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const hire = facts.hire;
  const base = facts.cases.base;

  const chapters: { id: string; title: string; note: string; frame: ReactNode }[] = [
    {
      id: 'connect',
      title: 'Connect',
      note: 'Connect QuickBooks and Stripe once. Nova reads 24 months of your books and checks every row. It never changes anything in them.',
      frame: (
        <div className="space-y-md">
          <div className="panel px-md">
            <Connected name="QuickBooks" />
            <Connected name="Stripe" />
          </div>
          <ReadingBooks reading={facts.reading} />
        </div>
      ),
    },
    {
      id: 'numbers',
      title: 'Your numbers',
      note: 'Cash, burn, revenue and runway, worked out the same way every time. Runway comes first: the month your money runs out.',
      frame: (
        <div className="space-y-md">
          <div className="panel p-lg">
            <p className="label">When the money runs out, base case</p>
            <p className="mt-xs flex items-baseline gap-sm">
              <span className="reading">
                {base.positive !== null || base.lasts ? '24+' : (base.n ?? '—')}
              </span>
              <span className="text-xl text-ink-2">months</span>
            </p>
            <p className="mt-xs text-md text-ink-2">
              {base.positive !== null
                ? `Cash-flow positive by ${monthLong(base.positive)}.`
                : `Money runs out in ${monthLong(base.month)}.`}
            </p>
          </div>
          <div className="panels sm:grid-cols-2">
            <MetricTile tile={facts.tiles[0]!} />
            <MetricTile tile={facts.tiles[2]!} />
          </div>
        </div>
      ),
    },
    {
      id: 'ask',
      title: 'Ask Nova',
      note: 'Ask in plain English. Nova answers from your saved numbers. The maths is done by code, never by the AI.',
      frame: (
        <div className="space-y-sm">
          <p className="ml-auto max-w-[85%] rounded-card bg-accent px-md py-sm text-md text-accent-ink">
            Can we afford two more engineers in January?
          </p>
          <div className="max-w-[92%] rounded-card border border-rule bg-paper-2 px-md py-sm">
            <p className="label mb-2xs">Nova</p>
            {hire ? (
              <p className="text-md text-ink">
                Yes, but it costs you time. Starting them in {monthLong(hire.start_month)}, your money would
                last until <span className="font-medium">{monthLong(hire.runway_month)}</span>
                {base.positive !== null ? (
                  <>
                    , {monthCount(hire.months_from_now)} from now. Without them it lasts 24+ months: you turn
                    cash-flow positive by {monthLong(base.positive)}.
                  </>
                ) : (
                  <>
                    {' '}
                    instead of {monthLong(base.month)}: {monthCount(hire.months_from_now)} from now instead of{' '}
                    {monthCount(hire.base_months_from_now)}.
                  </>
                )}
              </p>
            ) : (
              <p className="text-md text-ink">
                I don’t have that what-if in this run yet. Ask me again after the next one.
              </p>
            )}
            <p className="mt-sm flex items-center gap-2xs text-xs text-muted">
              <ShieldCheck size={14} aria-hidden="true" /> Every figure from the saved run
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'decide',
      title: 'Decide',
      note: 'See what a decision does to your runway before you make it: today, the change, and where it leaves you.',
      frame: hire ? (
        <div className="panel p-lg">
          <p className="label mb-sm">Two engineers from {monthLong(hire.start_month)}</p>
          <RunwayWaterfall
            bars={hire.waterfall}
            caption={`Runway in months, base case: ${hire.waterfall[0]?.text} today, ${hire.waterfall[2]?.text} with the hires.`}
          />
        </div>
      ) : null,
    },
    {
      id: 'remembers',
      title: 'Nova remembers',
      note: 'Tell Nova why you decided. It remembers, checks what happened, and shows how often its calls were right.',
      frame: (
        <div className="space-y-md">
          <article className="panel p-lg">
            <p className="label">{dayLong(facts.memory.decided_on)}</p>
            <p className="mt-2xs text-lg text-ink">{facts.memory.decision}</p>
            <dl className="mt-sm space-y-xs text-sm">
              <div>
                <dt className="inline text-muted">Why: </dt>
                <dd className="inline text-ink-2">{facts.memory.reason}</dd>
              </div>
              <div>
                <dt className="inline text-muted">Nova expected: </dt>
                <dd className="inline text-ink-2">{facts.memory.prediction}</dd>
              </div>
              {facts.memory.outcome ? (
                <div>
                  <dt className="inline text-muted">What happened: </dt>
                  <dd className="inline text-ink">{facts.memory.outcome}</dd>
                </div>
              ) : null}
            </dl>
          </article>
          <TrackRecordPanel record={facts.track} />
        </div>
      ),
    },
  ];

  const playing = !reduce && !held;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setAt((i) => (i + 1) % chapters.length), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, at, chapters.length]);

  const go = (i: number) => {
    const n = (i + chapters.length) % chapters.length;
    setAt(n);
    tabs.current[n]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      Home: 0,
      End: chapters.length - 1,
    };
    const to = moves[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };
  const ch = chapters[at]!;
  const status = reduce
    ? 'Pick a chapter to see it.'
    : held
      ? 'Paused while you look.'
      : 'Playing. Point at it to pause.';

  return (
    <div
      data-practice
      className="grid gap-lg lg:grid-cols-[17rem_minmax(0,1fr)]"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
      }}
    >
      <div>
        <div
          role="tablist"
          aria-label="Demo chapters"
          aria-orientation="vertical"
          onKeyDown={onKey}
          className="flex flex-col"
        >
          {chapters.map((c, i) => (
            <button
              key={c.id}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`chapter-tab-${c.id}`}
              aria-selected={i === at}
              aria-controls={`chapter-panel-${c.id}`}
              tabIndex={i === at ? 0 : -1}
              onClick={() => setAt(i)}
              className={`relative min-h-[48px] border-l-2 py-sm pl-md text-left transition-colors duration-short ${
                i === at ? 'border-accent text-ink' : 'border-rule text-muted hover:text-ink-2'
              }`}
            >
              <span className="num mr-sm text-sm">{String(i + 1).padStart(2, '0')}</span>
              <span className="text-md">{c.title}</span>
              {i === at && playing ? (
                <span
                  key={`bar-${at}`}
                  aria-hidden="true"
                  className="chapter-progress absolute bottom-0 left-[-2px] top-0 w-[2px] bg-ink"
                  style={{ animationDuration: `${STEP_MS}ms` }}
                />
              ) : null}
            </button>
          ))}
        </div>
        <p className="mt-lg max-w-xs text-sm text-ink-2">{ch.note}</p>
        <p className="mt-sm text-xs text-muted">{status}</p>
      </div>

      <div
        role="tabpanel"
        id={`chapter-panel-${ch.id}`}
        aria-labelledby={`chapter-tab-${ch.id}`}
        className="min-h-[420px] min-w-0 rounded-[14px] border border-rule bg-paper-3 p-md md:p-lg"
      >
        <div key={ch.id} className="chapter-frame">
          {ch.frame}
        </div>
      </div>
    </div>
  );
}
