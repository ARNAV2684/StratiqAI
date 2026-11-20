'use client';
/**
 * Boot (S2.2.5), ported from Nova's: the cinematic first seconds. Nova wakes up, reads the books step by
 * step, and offers the morning briefing. The steps show what the run read (QuickBooks and Stripe only in V1,
 * so the demo's payroll step is dropped). Every figure is the run's.
 */
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AS_OF, findResult } from '@stratiq/mock-run';
import { ModeToggle, OrbStill, cents, count, speak, useNova, type Mood } from '@stratiq/ui/nova';
import {
  AnimatePresence,
  ArrowRight,
  Check,
  Volume2,
  VolumeX,
  motion,
  useReducedMotion,
} from '@stratiq/ui/nova/kit';
import { useAppHref, useRun } from '../run-context';
import { markIntroSeen } from './intro-seen';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={240} />,
});

export function Boot({ founder }: { founder?: string }) {
  const run = useRun();
  const href = useAppHref();
  const router = useRouter();
  const reduce = useReducedMotion();
  const voiceOn = useNova((s) => s.voiceOn);
  const r = run.facts.reading;
  const steps: [string, string][] = [
    ['Connecting to QuickBooks', `${count(r.ledger_lines)} ledger lines`],
    ['Connecting to Stripe', `${count(r.customers_found)} customers`],
    ['Reading bank balances', cents(findResult(run, 'available_cash', AS_OF)?.value ?? null)],
    ['Running overnight checks', `${r.checks_passed} checks passed`],
    ['Loading memory', `${count(run.facts.memories.length)} decisions`],
  ];
  const [done, setDone] = useState(reduce ? steps.length : 0);
  const [speaking, setSpeaking] = useState(false);
  const ready = done >= steps.length;
  const mood: Mood = speaking ? 'speaking' : ready ? 'idle' : 'thinking';
  const hello = founder ? `Good morning, ${founder}.` : 'Good morning!';

  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setDone((d) => d + 1), done === 0 ? 900 : 520);
    return () => clearTimeout(t);
  }, [done, ready]);

  const start = () => {
    setSpeaking(true);
    markIntroSeen();
    if (voiceOn) void speak(`${hello} Let's take a look.`);
    setTimeout(() => router.push(href('/command')), reduce ? 0 : 900);
  };

  return (
    <div className="relative grid min-h-dvh place-items-center bg-paper px-md py-xl">
      <div className="absolute left-lg top-lg text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</div>
      <div className="absolute right-md top-md flex items-center gap-xs">
        <ModeToggle />
        <button
          type="button"
          onClick={() => {
            markIntroSeen();
            router.push(href('/command'));
          }}
          className="btn btn-sm btn-quiet"
        >
          Skip intro
        </button>
      </div>

      <div className="relative flex w-full max-w-5xl flex-col items-center gap-2xl lg:flex-row lg:items-center lg:gap-3xl">
        <div
          className="grid h-[240px] w-[240px] shrink-0 place-items-center md:h-[300px] md:w-[300px]"
          aria-hidden="true"
        >
          <NovaOrb mood={mood} size={240} />
        </div>

        <div className="w-full max-w-md">
          <h2 className="label mb-md" aria-live="polite">
            {ready ? 'Ready' : 'Waking up'}: Nova, your AI CFO
          </h2>
          <ul className="border-t border-rule">
            {steps.map(([label, detail], i) => (
              <li
                key={label}
                className={`flex min-h-[40px] items-center justify-between gap-md border-b border-rule text-sm transition-opacity duration-short ${i <= done ? 'opacity-100' : 'opacity-0'}`}
              >
                <span className="flex items-center gap-xs text-ink-2">
                  {i < done ? (
                    <Check size={16} aria-hidden="true" className="text-ok" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="keep-motion h-4 w-4 animate-spin rounded-full border border-rule-2 border-t-ink"
                    />
                  )}
                  {label}
                </span>
                {i < done && <span className="num text-muted">{detail}</span>}
              </li>
            ))}
          </ul>

          <AnimatePresence>
            {ready && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="mt-xl"
              >
                <h1 className="max-w-[18ch] text-[2.25rem] leading-[1.1] md:text-[2.75rem]">
                  {hello}
                  <br />
                  I’m Nova, your AI CFO.
                </h1>
                <p className="mt-sm text-lg text-ink-2">
                  I’ve read {run.company.name}’s books overnight. Want the two-minute briefing?
                </p>
                <div className="mt-lg flex flex-wrap items-center gap-md">
                  <button
                    type="button"
                    onClick={start}
                    className="btn btn-primary min-h-[44px] px-lg text-md"
                  >
                    Start my briefing <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <span className="flex items-center gap-2xs text-sm text-muted">
                    {voiceOn ? (
                      <Volume2 size={16} aria-hidden="true" />
                    ) : (
                      <VolumeX size={16} aria-hidden="true" />
                    )}
                    {voiceOn ? 'Sound on' : 'Sound off'}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
