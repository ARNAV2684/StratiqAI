'use client';
/**
 * Boot (S2.2.5), ported from Nova's: the cinematic first seconds, as a loading screen. Nova reads the books
 * step by step, says hello, and the Command Center opens by itself. The steps show what the run read (QuickBooks and Stripe only in V1,
 * so the demo's payroll step is dropped). Every figure is the run's.
 */
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AS_OF, findResult } from '@stratiq/mock-run';
import {
  OrbStill,
  cents,
  count,
  speak,
  useNova,
  useVoiceActive,
  useVoiceShortcut,
  voiceActive,
  type Mood,
} from '@stratiq/ui/nova';
import { Check, Volume2, VolumeX, useReducedMotion } from '@stratiq/ui/nova/kit';
import { LookToggle } from '@/components/look/look-toggle';
import { Sky } from '@/components/look/sky';
import { hasRunFacts } from '@/lib/run/company-run';
import { useAppHref, useMaybeRun, useRun } from '../run-context';
import { markIntroSeen } from './intro-seen';
import { ShortWake } from './short-wake';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={240} />,
});

/**
 * Nova's hello at the end of Boot. The intro has no app shell to apply the founder's remembered mute, so this
 * applies it first: muted means no sound and no paid voice call. (Found in S11.4.1's test run, 2 Dec 2026:
 * Boot spoke through ElevenLabs with the voice off. Arnav: "Fix it in this chat piece".)
 */
export function sayHello(text: string): void {
  useNova.getState().loadVoiceChoice();
  if (voiceActive(useNova.getState())) void speak(text);
}

/** Boot counts what the run read (its facts); without them, the short welcome instead (S9 chunk A). */
export function Boot({ founder }: { founder?: string }) {
  const run = useMaybeRun();
  if (!run || !hasRunFacts(run)) return <ShortWake founder={founder} />;
  return <FullBoot founder={founder} />;
}

function FullBoot({ founder }: { founder?: string }) {
  const run = useRun();
  const href = useAppHref();
  const router = useRouter();
  const reduce = useReducedMotion();
  const voiceOn = useVoiceActive();
  const loadVoiceChoice = useNova((s) => s.loadVoiceChoice);
  useEffect(() => loadVoiceChoice(), [loadVoiceChoice]); // the sound icon shows the remembered choice
  useVoiceShortcut(); // Shift+M mutes Nova here too; the sound icon shows the change
  const r = run.facts.reading;
  const steps: [string, string][] = [
    ['Connecting to QuickBooks', `${count(r.ledger_lines)} ledger lines`],
    ['Connecting to Stripe', `${count(r.customers_found)} customers`],
    ['Reading bank balances', cents(findResult(run, 'available_cash', AS_OF)?.value ?? null)],
    ['Running overnight checks', `${r.checks_passed} checks passed`],
    ['Loading memory', `${count(run.facts.memories.length)} decisions`],
  ];
  const [done, setDone] = useState(reduce ? steps.length : 0);
  const ready = done >= steps.length;
  const mood: Mood = ready ? 'speaking' : 'thinking';
  const hello = founder ? `Good morning, ${founder}.` : 'Good morning!';

  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setDone((d) => d + 1), done === 0 ? 900 : 520);
    return () => clearTimeout(t);
  }, [done, ready]);

  // Boot is a loading screen (Arnav, 21 Nov 2026: "After booting, directly it should go to the command"):
  // once the books are read, Nova says hello and the Command Center opens by itself.
  useEffect(() => {
    if (!ready) return;
    markIntroSeen();
    sayHello(`${hello} Let's take a look.`);
    const t = setTimeout(() => router.push(href('/command')), reduce ? 0 : 900);
    return () => clearTimeout(t);
  }, [ready, hello, router, href, reduce]);

  return (
    <div className="relative grid min-h-dvh place-items-center px-md py-xl">
      <Sky />
      <div className="absolute left-lg top-lg text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</div>
      <div className="absolute right-md top-md flex items-center gap-xs">
        <LookToggle />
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
          <h1 className="mb-md text-2xl" aria-live="polite">
            {ready ? 'Ready.' : 'Nova is reading your books'}
          </h1>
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

          <p className="mt-lg flex items-center gap-2xs text-sm text-muted" aria-live="polite">
            {voiceOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
            {ready ? `${hello} Opening your Command Center…` : 'Reading your books…'}
          </p>
        </div>
      </div>
    </div>
  );
}
