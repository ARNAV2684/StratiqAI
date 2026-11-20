// Wake: Nova messages you first. The video opens on the founder's phone at 7:04 AM:
// the books synced overnight, the checks passed, and one thing needs attention. Tap, and the Command Center opens.
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Volume2 } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { NOVEMBER_BUDGET, RECEIVABLES } from '@/data/company';
import { CHECKS_TOTAL, CHECKS_ALL_PASS } from '@/engine/checks';
import { money, monthsShort, pct } from '@/engine/format';
import { BASE } from '@/engine/projection';
import NovaMascot from '@/nova/NovaMascot';
import NovaOrb from '@/nova/NovaOrb';
import { speak } from '@/nova/voice';
import { useNova } from '@/nova/store';

const mk = NOVEMBER_BUDGET.find((b) => b.category === 'marketing')!;
const late = [...RECEIVABLES].sort((a, b) => b.daysOverdue - a.daysOverdue).find((r) => r.daysOverdue > 30 && r.likelihood > 0.5)!;

const MAIN = {
  time: 'now',
  lines: [
    `Good morning, ${BRAND.founder}. Books synced overnight, ${CHECKS_ALL_PASS ? `all ${CHECKS_TOTAL} checks passed` : 'some checks need you'}.`,
    `You have ${monthsShort(BASE.runway)} months of money left.`,
    `One thing needs you today: November marketing is at ${pct(mk.spent / mk.budget, 0)} of budget, and we're 12 days in.`,
  ],
};
const EARLIER = {
  time: '9:41 PM',
  text: `${late.customer} is ${late.daysOverdue} days late on ${money(late.amount)}. I drafted a friendly reminder for you to approve.`,
};

/** The app icon on the lock screen: Nova's face. */
function AppIcon() {
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-[7px] bg-device-glass-2">
      <NovaMascot mood="idle" size={20} follow={false} />
    </span>
  );
}

function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-[600px] w-[296px] shrink-0 rounded-[44px] border border-device-rule bg-device p-[10px]">
      <div className="relative h-full w-full overflow-hidden rounded-[36px] bg-device-screen">
        <div aria-hidden="true" className="absolute left-1/2 top-2.5 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-device" />
        {children}
      </div>
    </div>
  );
}

export default function Wake() {
  const reduce = useReducedMotion();
  const nav = useNavigate();
  const voiceOn = useNova((s) => s.voiceOn);
  const [show, setShow] = useState(!!reduce);
  const [opening, setOpening] = useState(false);
  const [chime, setChime] = useState(false);

  useEffect(() => {
    document.title = `${BRAND.product} · ${BRAND.assistant}, your AI CFO`;
    if (reduce) return;
    const t = setTimeout(() => setShow(true), 1300);
    return () => clearTimeout(t);
  }, [reduce]);

  // Nova perks up when its notification lands, then settles.
  useEffect(() => {
    if (!show || reduce) return;
    setChime(true);
    const t = setTimeout(() => setChime(false), 1600);
    return () => clearTimeout(t);
  }, [show, reduce]);

  const open = () => {
    if (opening) return;
    setOpening(true);
    // The tap is the user gesture browsers need before speech is allowed.
    if (voiceOn) speak(`Good morning, ${BRAND.founder}. Let's take a look.`);
    setTimeout(() => nav('/command'), reduce ? 0 : 750);
  };

  return (
    <div className="relative grid min-h-dvh place-items-center bg-paper px-md py-xl">
      <div className="absolute left-lg top-lg text-lg font-medium tracking-[-0.02em] text-ink">{BRAND.product}</div>
      <Link to="/command" className="btn btn-sm btn-quiet absolute right-md top-md">
        Skip
      </Link>

      <motion.div
        animate={opening ? { opacity: 0, scale: 0.98 } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex w-full max-w-5xl flex-col-reverse items-center gap-2xl lg:flex-row lg:justify-center lg:gap-3xl"
      >
        <motion.div initial={reduce ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>
          <Phone>
            <div className="pt-16 text-center text-device-ink">
              <div className="text-sm text-device-muted">Thursday, November 12</div>
              <div className="num text-[4.25rem] leading-none tracking-[-0.04em]">7:04</div>
            </div>
            <div className="absolute inset-x-sm top-[196px] space-y-xs">
              <AnimatePresence>
                {show && (
                  <motion.button
                    type="button"
                    key="main"
                    onClick={open}
                    autoFocus
                    initial={reduce ? false : { y: -32, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="block w-full rounded-[20px] bg-device-glass p-sm text-left text-device-ink transition-colors duration-short hover:bg-device-rule active:scale-[0.99]"
                    aria-label={`Open ${BRAND.product}: ${MAIN.lines.join(' ')}`}
                  >
                    <div className="mb-2xs flex items-center justify-between gap-xs">
                      <span className="flex items-center gap-xs text-xs">
                        <AppIcon />
                        <span className="font-medium">{BRAND.assistant}</span>
                        <span className="text-device-muted">your AI CFO</span>
                      </span>
                      <span className="text-xs text-device-muted">{MAIN.time}</span>
                    </div>
                    {MAIN.lines.map((l, i) => (
                      <p key={i} className={i === 1 ? 'mt-2xs text-sm font-medium leading-snug' : 'mt-2xs text-sm leading-snug text-device-ink'}>
                        {l}
                      </p>
                    ))}
                  </motion.button>
                )}
                {show && (
                  <motion.div key="earlier" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 0.5 }} className="mx-xs rounded-[16px] bg-device-glass-2 p-sm text-device-muted">
                    <div className="mb-2xs flex justify-between gap-xs text-xs">
                      <span className="font-medium text-device-ink">{BRAND.assistant}, yesterday</span>
                      <span>{EARLIER.time}</span>
                    </div>
                    <p className="text-xs leading-snug">{EARLIER.text}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div aria-hidden="true" className="absolute bottom-2.5 left-1/2 h-[4px] w-[110px] -translate-x-1/2 rounded-full bg-device-muted" />
          </Phone>
        </motion.div>

        <div className="max-w-md text-center lg:text-left">
          <div className="mb-lg flex justify-center lg:justify-start">
            <NovaOrb mood={opening || chime ? 'speaking' : 'idle'} size={140} />
          </div>
          <h1 className="mx-auto max-w-[14ch] text-[2.75rem] leading-[1.05] md:text-[3.25rem] lg:mx-0">Your CFO messages you first.</h1>
          <p className="mx-auto mt-md max-w-[34ch] text-lg text-ink-2 lg:mx-0">Overnight, {BRAND.assistant} checks your books and tells you what matters, in plain English.</p>
          <div className="mt-lg flex flex-wrap items-center justify-center gap-x-md gap-y-sm lg:justify-start">
            <button type="button" onClick={open} className="btn btn-primary min-h-[44px] px-lg text-md">
              Open today’s briefing
            </button>
            <Link to="/boot" className="link text-sm">
              Watch {BRAND.assistant} read the books
            </Link>
          </div>
          {voiceOn && (
            <p className="mt-md flex items-center justify-center gap-2xs text-sm text-muted lg:justify-start">
              <Volume2 size={14} aria-hidden="true" /> Sound on: {BRAND.assistant} talks you through it
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
