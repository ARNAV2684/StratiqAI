'use client';
/**
 * Wake (S2.2.5, S2.6.20), ported from Nova's: Nova messages you first. The founder's phone shows Nova's
 * morning notification: the books synced, when the money runs out, and the one thing that needs them today.
 * It is the morning email's layout at phone-notification size (S13.5.4). Shown once after the first sign-in
 * (Arnav, 21 Nov 2026: "First sign-in + website"). Every figure is the run's.
 */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { AS_OF, findResult } from '@stratiq/mock-run';
import { OrbStill, monthLong, useNova, useVoiceShortcut } from '@stratiq/ui/nova';
import { AnimatePresence, Volume2, motion, useReducedMotion } from '@stratiq/ui/nova/kit';
import { LookToggle } from '@/components/look/look-toggle';
import { Sky } from '@/components/look/sky';
import { lastsWords } from '@/lib/format/month-words';
import { hasRunFacts } from '@/lib/run/company-run';
import { useAppHref, useMaybeRun, useRun } from '../run-context';
import { markIntroSeen } from './intro-seen';
import { ShortWake } from './short-wake';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={140} />,
});
/** The same 3D orb as the app icon on the phone (Arnav, 21 Nov 2026: "change it to nova"). */
const IconOrb = dynamic(() => import('@stratiq/ui/nova/orb'), {
  ssr: false,
  loading: () => <OrbStill size={28} />,
});

function Phone({ children }: { children: ReactNode }) {
  return (
    <div className="relative h-[600px] w-[296px] shrink-0 rounded-[44px] border border-device-rule bg-device p-[10px]">
      <div className="relative h-full w-full overflow-hidden rounded-[36px] bg-device-screen">
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-2.5 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-device"
        />
        {children}
      </div>
    </div>
  );
}

/** A run without facts (a real company's, until chunk G), or none yet, gets the short welcome (S9 chunk A). */
export function Wake({ founder, bootHref }: { founder?: string; bootHref?: string }) {
  const run = useMaybeRun();
  if (!run || !hasRunFacts(run)) return <ShortWake founder={founder} />;
  return <FullWake founder={founder} bootHref={bootHref} />;
}

function FullWake({ founder, bootHref }: { founder?: string; bootHref?: string }) {
  const run = useRun();
  const href = useAppHref();
  const router = useRouter();
  const reduce = useReducedMotion();
  const voiceOn = useNova((s) => s.voiceOn);
  const loadVoiceChoice = useNova((s) => s.loadVoiceChoice);
  // The intro has no app shell, so it applies the remembered mute itself: "Sound on" shows only when it is.
  useEffect(() => loadVoiceChoice(), [loadVoiceChoice]);
  useVoiceShortcut(); // Shift+M mutes Nova before the hello is said
  const [show, setShow] = useState(!!reduce);
  const [opening, setOpening] = useState(false);
  const [chime, setChime] = useState(false);

  const top = run.facts.actions.find((a) => a.priority === 'high' && a.kind === 'problem');
  const nova = run.facts.memories.find((m) => m.origin === 'nova_found');
  const synced = new Date(run.facts.trust.synced_at);
  const day = synced.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const hello = founder ? `Good morning, ${founder}.` : 'Good morning!';

  const lines = [
    `${hello} Books synced overnight, all ${run.facts.trust.checks_passed} checks passed.`,
    `Your money ${lastsWords(run, 'base')}.`,
    `One thing needs you today: ${(top?.title ?? 'nothing urgent').replace(/^./, (c) => c.toLowerCase())}.`,
  ];

  useEffect(() => {
    if (reduce) return;
    // The notification lands, and Nova perks up for a moment, then settles.
    let settle: ReturnType<typeof setTimeout> | undefined;
    const t = setTimeout(() => {
      setShow(true);
      setChime(true);
      settle = setTimeout(() => setChime(false), 1600);
    }, 1300);
    return () => {
      clearTimeout(t);
      if (settle) clearTimeout(settle);
    };
  }, [reduce]);

  // Opening the briefing goes through Boot, Nova's loading screen, then the Command Center
  // (Arnav, 21 Nov 2026: "Just put 'open today's briefing,' and then the boot should come").
  const open = () => {
    if (opening) return;
    setOpening(true);
    setTimeout(() => router.push(bootHref ?? href('/boot')), reduce ? 0 : 600);
  };

  return (
    <div className="relative grid min-h-dvh place-items-center px-md py-xl">
      <Sky />
      <div className="absolute left-lg top-lg text-lg font-medium tracking-[-0.02em] text-ink">StratiqAI</div>
      <div className="absolute right-md top-md flex items-center gap-xs">
        <LookToggle />
        <Link href={href('/command')} onClick={markIntroSeen} className="btn btn-sm btn-quiet">
          Skip
        </Link>
      </div>

      <motion.div
        animate={opening ? { opacity: 0, scale: 0.98 } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex w-full max-w-5xl flex-col-reverse items-center gap-2xl lg:flex-row lg:justify-center lg:gap-3xl"
      >
        <motion.div
          initial={reduce ? false : { y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        >
          <Phone>
            <div className="pt-16 text-center text-device-ink">
              <div className="text-sm text-device-muted">{day}</div>
              <div className="num text-[4.25rem] leading-none tracking-[-0.04em]">7:04</div>
            </div>
            <div className="absolute inset-x-sm top-[196px] space-y-xs">
              <AnimatePresence>
                {show && (
                  <motion.button
                    type="button"
                    key="main"
                    onClick={open}
                    initial={reduce ? false : { y: -32, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="block w-full rounded-[20px] bg-device-glass p-sm text-left text-device-ink transition-colors duration-short hover:bg-device-rule active:scale-[0.99]"
                  >
                    <div className="mb-2xs flex items-center justify-between gap-xs">
                      <span className="flex items-center gap-xs text-xs">
                        <span
                          className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-device-glass-2"
                          aria-hidden="true"
                        >
                          <IconOrb mood={chime ? 'speaking' : 'idle'} size={28} follow={false} />
                        </span>
                        <span className="font-medium">Nova</span>
                        <span className="text-device-muted">your AI CFO</span>
                      </span>
                      <span className="text-xs text-device-muted">now</span>
                    </div>
                    {lines.map((l, i) => (
                      <p
                        key={l}
                        className={
                          i === 1
                            ? 'mt-2xs text-sm font-medium leading-snug'
                            : 'mt-2xs text-sm leading-snug text-device-ink'
                        }
                      >
                        {l}
                      </p>
                    ))}
                  </motion.button>
                )}
                {show && nova && (
                  <motion.div
                    key="earlier"
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: reduce ? 0 : 0.5 }}
                    className="mx-xs rounded-[16px] bg-device-glass-2 p-sm text-device-muted"
                  >
                    <div className="mb-2xs flex justify-between gap-xs text-xs">
                      <span className="font-medium text-device-ink">Nova, yesterday</span>
                      <span>9:41 PM</span>
                    </div>
                    <p className="text-xs leading-snug">
                      {nova.decision}. {nova.prediction}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div
              aria-hidden="true"
              className="absolute bottom-2.5 left-1/2 h-[4px] w-[110px] -translate-x-1/2 rounded-full bg-device-muted"
            />
          </Phone>
        </motion.div>

        <div className="max-w-md text-center lg:text-left">
          <div className="mb-lg flex justify-center lg:justify-start" aria-hidden="true">
            <NovaOrb mood={opening || chime ? 'speaking' : 'idle'} size={140} />
          </div>
          <h1 className="mx-auto max-w-[14ch] text-[2.75rem] leading-[1.05] md:text-[3.25rem] lg:mx-0">
            Your CFO messages you first.
          </h1>
          <p className="mx-auto mt-md max-w-[34ch] text-lg text-ink-2 lg:mx-0">
            Overnight, Nova checks your books and tells you what matters, in plain English.
          </p>
          <div className="mt-lg flex flex-wrap items-center justify-center gap-x-md gap-y-sm lg:justify-start">
            <button type="button" onClick={open} className="btn btn-primary min-h-[44px] px-lg text-md">
              Open today’s briefing
            </button>
          </div>
          {voiceOn && (
            <p className="mt-md flex items-center justify-center gap-2xs text-sm text-muted lg:justify-start">
              <Volume2 size={14} aria-hidden="true" /> Sound on: Nova talks you through it
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
