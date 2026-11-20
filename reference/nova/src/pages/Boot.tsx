// Boot: the cinematic first ten seconds. Nova wakes up, reads the books, and offers the morning briefing.
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Volume2, VolumeX } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { money } from '@/engine/format';
import { SNAP } from '@/engine/metrics';
import { CHECKS_PASSED, CHECKS_TOTAL } from '@/engine/checks';
import NovaOrb from '@/nova/NovaOrb';
import { speak } from '@/nova/voice';
import { useNova, type Mood } from '@/nova/store';

const STEPS = [
  ['Connecting to QuickBooks', '18,240 entries'],
  ['Connecting to Stripe', `${SNAP.customers} subscriptions`],
  ['Reading bank balances', money(SNAP.cash)],
  ['Connecting to Gusto payroll', `${SNAP.headcount} people`],
  ['Running overnight checks', `${CHECKS_PASSED} of ${CHECKS_TOTAL} passed`],
  ['Loading memory', '4 decisions, 6 facts'],
];

export default function Boot() {
  const reduce = useReducedMotion();
  const nav = useNavigate();
  const voiceOn = useNova((s) => s.voiceOn);
  const [done, setDone] = useState(reduce ? STEPS.length : 0);
  const [mood, setMood] = useState<Mood>('thinking');
  const ready = done >= STEPS.length;

  useEffect(() => {
    document.title = `${BRAND.assistant} is waking up · ${BRAND.product}`;
  }, []);

  useEffect(() => {
    if (ready) {
      setMood('idle');
      return;
    }
    const t = setTimeout(() => setDone((d) => d + 1), done === 0 ? 900 : 520);
    return () => clearTimeout(t);
  }, [done, ready]);

  const start = () => {
    setMood('speaking');
    if (voiceOn) speak(`Good morning, ${BRAND.founder}. Let's take a look.`);
    setTimeout(() => nav('/command'), reduce ? 0 : 900);
  };

  return (
    <div className="relative grid min-h-dvh place-items-center bg-paper px-md py-xl">
      <div className="absolute left-lg top-lg text-lg font-medium tracking-[-0.02em] text-ink">{BRAND.product}</div>
      <button type="button" onClick={() => nav('/command')} className="btn btn-sm btn-quiet absolute right-md top-md">
        Skip intro
      </button>

      <div className="relative flex w-full max-w-5xl flex-col items-center gap-2xl lg:flex-row lg:items-center lg:gap-3xl">
        <div className="grid h-[240px] w-[240px] shrink-0 place-items-center md:h-[300px] md:w-[300px]">
          <NovaOrb mood={mood} size={240} />
        </div>

        <div className="w-full max-w-md">
          <h2 className="label mb-md" aria-live="polite">
            {ready ? 'Ready' : 'Waking up'}: {BRAND.assistant}, {BRAND.assistantRole}
          </h2>
          <ul className="border-t border-rule">
            {STEPS.map(([label, detail], i) => (
              <li key={label} className={`flex min-h-[40px] items-center justify-between gap-md border-b border-rule text-sm transition-opacity duration-short ${i <= done ? 'opacity-100' : 'opacity-0'}`}>
                <span className="flex items-center gap-xs text-ink-2">
                  {i < done ? <Check size={16} aria-hidden="true" className="text-ok" /> : <span aria-hidden="true" className="keep-motion h-4 w-4 animate-spin rounded-full border border-rule-2 border-t-ink" />}
                  {label}
                </span>
                {i < done && <span className="num text-muted">{detail}</span>}
              </li>
            ))}
          </ul>

          <AnimatePresence>
            {ready && (
              <motion.div initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="mt-xl">
                <h1 className="max-w-[18ch] text-[2.25rem] leading-[1.1] md:text-[2.75rem]">
                  Good morning, {BRAND.founder}.<br />
                  I’m {BRAND.assistant}, your AI CFO.
                </h1>
                <p className="mt-sm text-lg text-ink-2">I’ve read {BRAND.company}’s books overnight. Want the two-minute briefing?</p>
                <div className="mt-lg flex flex-wrap items-center gap-md">
                  <button type="button" onClick={start} className="btn btn-primary min-h-[44px] px-lg text-md" autoFocus>
                    Start my briefing <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <span className="flex items-center gap-2xs text-sm text-muted">
                    {voiceOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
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
