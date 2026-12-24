'use client';
// Ported from Arnav's Nova frontend (S2.2.3). The roaming companion. Nova, as the orb, hops to the corner of whatever it is explaining (the panel gets a blue edge),
// and its words run as subtitles at the bottom of the screen: white text on a band that hugs each line, no box.
import { AnimatePresence, motion, useReducedMotion, useSpring } from 'framer-motion';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2, VolumeX, X } from 'lucide-react';
import { useNova, useVoiceActive } from './store';
import { VOICE_SHORTCUT } from './useVoiceShortcut';
import { OrbStill } from './OrbStill';
import { Figures } from '../figures';

// Three.js loads after the page, in its own chunk, so pages stay fast (S2.2.3).
const NovaOrb = lazy(() => import('./NovaOrb'));
const ASSISTANT = 'Nova';

const ROAM = 92;
const DOCK = 76;
const TOP = 72; // just below the top bar

export function NovaCompanion({
  hidden = false,
  onNavigate,
  onRemember,
}: {
  hidden?: boolean;
  /** Opens a page in the app (the companion doesn't know the router). */
  onNavigate: (to: string) => void;
  /** "Save to memory" on what Nova is saying (8 Dec 2026); no button without it. */
  onRemember?: (text: string) => void;
}) {
  const { line, mood, queue, step, consoleOpen, next, dismiss, toggleVoice, openConsole } = useNova();
  const voiceOn = useVoiceActive();
  const reduce = useReducedMotion() ?? false;

  const x = useSpring(typeof window !== 'undefined' ? window.innerWidth - DOCK - 24 : 0, {
    stiffness: 120,
    damping: 20,
    mass: 1,
  });
  const y = useSpring(typeof window !== 'undefined' ? window.innerHeight - DOCK - 24 : 0, {
    stiffness: 120,
    damping: 20,
    mass: 1,
  });
  const [size, setSize] = useState(DOCK);
  const [gone, setGone] = useState(false);
  const [mathOpen, setMathOpen] = useState(false);
  const caption = useRef<HTMLDivElement>(null);
  // The orb is placed from the window's size, which only the browser knows: render it after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const anchorId = line?.anchor;

  // each new line starts with its math folded away
  useEffect(() => setMathOpen(false), [line]);

  // Bring the anchor into view and mark it while Nova talks about it.
  useEffect(() => {
    if (!anchorId) return;
    const el = document.querySelector<HTMLElement>(`[data-nova="${anchorId}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const inTopBar = r.top < 70;
    // keep room above the anchor for Nova to perch, and below it for the caption
    if (!inTopBar && (r.top < 176 || r.bottom > vh - 210)) {
      const target = r.height < vh - 400 ? Math.max(176, (vh - 210 - r.height) / 2 + 40) : 176;
      window.scrollBy({ top: r.top - target, behavior: reduce ? 'auto' : 'smooth' });
    }
    el.setAttribute('data-nova-active', 'true');
    return () => el.removeAttribute('data-nova-active');
  }, [anchorId, line, reduce]);

  // Per-frame placement, done imperatively to avoid re-rendering every frame.
  useLayoutEffect(() => {
    let raf = 0;
    let lastSize = size;
    // start from the current state: this effect restarts when the console closes, and a fresh `false` here
    // would never notice gone → visible, leaving Nova hidden on every page after the first Ask
    let lastGone = gone;
    const tick = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const el = anchorId ? document.querySelector<HTMLElement>(`[data-nova="${anchorId}"]`) : null;
      const s = line ? ROAM : DOCK;
      const dock: [number, number] = [vw - s - 24, vh - s - 24];
      const r = el && !reduce ? el.getBoundingClientRect() : null;
      const cap = line && !consoleOpen ? caption.current : null;

      // where the subtitles sit, so Nova can keep clear of them
      const cr = cap?.getBoundingClientRect();
      const box = cr ? { left: cr.left, right: cr.right, top: cr.top, bottom: cr.bottom } : null;
      const clear = ([cx, cy]: [number, number]) =>
        cy >= TOP &&
        cy + s <= vh - 8 &&
        cx >= 8 &&
        cx + s <= vw - 8 &&
        (!box || cx + s < box.left - 6 || cx > box.right + 6 || cy + s < box.top - 6 || cy > box.bottom + 6);

      // perch beside what Nova explains, never on it and never under its own caption; first spot that is clear wins
      const spots: [number, number][] = [];
      if (r) {
        const right = Math.min(r.right - s, vw - s - 10);
        spots.push([right, r.top - s - 4], [right, r.bottom + 6], [right - 10, Math.max(r.top, TOP) + 10]);
      }
      if (box)
        spots.push(
          [Math.min(box.right - s * 0.6, vw - s - 10), box.top - s - 6],
          [Math.min(box.right + 10, vw - s - 10), box.top],
        );
      spots.push(dock);
      const [tx, ty] = spots.find(clear) ?? dock;
      // after a resize, jump rather than glide in from off-screen
      if (x.get() > vw - s || x.get() < 0) x.jump(tx);
      else x.set(tx);
      if (y.get() > vh - s || y.get() < 0) y.jump(ty);
      else y.set(ty);
      if (s !== lastSize) setSize((lastSize = s));
      // the console has its own Nova; this one steps aside
      const g = consoleOpen;
      if (g !== lastGone) setGone((lastGone = g));

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [anchorId, line, reduce, consoleOpen]);

  // keyboard: → next, Esc dismiss
  useEffect(() => {
    if (!line) return;
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input,textarea')) return;
      if (e.key === 'ArrowRight') next();
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [line, next, dismiss]);

  if (hidden || !mounted) return null;
  const isBriefing = queue.length > 1;
  const showCaption = !!line && !consoleOpen;

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-[350]">
      <motion.div
        className="pointer-events-auto absolute left-0 top-0"
        style={{ x, y, width: size, height: size }}
        animate={{ opacity: gone ? 0 : 1, scale: gone ? 0.6 : 1 }}
        transition={{ duration: 0.22 }}
      >
        <button
          type="button"
          onClick={() => (line ? next() : openConsole(!consoleOpen))}
          className="relative block h-full w-full rounded-full transition-transform duration-micro active:scale-95"
          aria-label={line ? 'Next' : `Ask ${ASSISTANT}`}
          title={line ? 'Next (→)' : `Ask ${ASSISTANT} (Ctrl+K)`}
          tabIndex={gone ? -1 : 0}
        >
          <Suspense fallback={<OrbStill size={size} />}>
            <NovaOrb mood={mood} size={size} />
          </Suspense>
        </button>
      </motion.div>

      <AnimatePresence>
        {showCaption && (
          <div
            ref={caption}
            data-nova-caption
            className="pointer-events-none absolute bottom-lg left-1/2 w-[min(880px,calc(100%-24px))] -translate-x-1/2 lg:left-[calc(50%+120px)] lg:w-[min(880px,calc(100%-300px))]"
          >
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="subtitle"
            >
              <AnimatePresence mode="wait">
                <motion.p
                  key={line.text}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="mx-auto max-w-[min(860px,100%)] [text-wrap:balance]"
                  role="status"
                  aria-live="polite"
                >
                  <span className="subtitle-line">
                    <span className="subtitle-who">{ASSISTANT}</span>
                    <Figures text={line.text} />
                  </span>
                </motion.p>
              </AnimatePresence>
              {mathOpen && line.math && (
                <div className="mt-2xs space-y-3xs">
                  {line.math.map((m) => (
                    <p key={m} className="mx-auto max-w-[60ch]">
                      <span className="subtitle-line subtitle-math num">{m}</span>
                    </p>
                  ))}
                </div>
              )}
              <div className="pointer-events-auto mt-xs flex flex-wrap items-center justify-center gap-2xs">
                {isBriefing && (
                  <span className="subtitle-meta num">
                    {step + 1} of {queue.length}
                  </span>
                )}
                {line.math && (
                  <button
                    type="button"
                    className="subtitle-ctl"
                    onClick={() => setMathOpen((o) => !o)}
                    aria-expanded={mathOpen}
                  >
                    {mathOpen ? 'Hide the math' : 'Show the math'}
                  </button>
                )}
                {onRemember && (
                  <button type="button" className="subtitle-ctl" onClick={() => onRemember(line.text)}>
                    Save to memory
                  </button>
                )}
                {line.cta && (
                  <button
                    type="button"
                    className="subtitle-ctl subtitle-ctl-primary"
                    onClick={() => {
                      const cta = line.cta!;
                      dismiss();
                      if (cta.to) onNavigate(cta.to);
                      if (cta.question)
                        window.dispatchEvent(new CustomEvent('nova:ask', { detail: cta.question }));
                    }}
                  >
                    {line.cta.label}
                  </button>
                )}
                {isBriefing ? (
                  <>
                    <button type="button" onClick={dismiss} className="subtitle-ctl">
                      Skip
                    </button>
                    <button type="button" onClick={next} className="subtitle-ctl subtitle-ctl-primary">
                      {step < queue.length - 1 ? 'Next' : 'Done'} <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={dismiss} className="subtitle-ctl subtitle-ctl-primary">
                    Got it
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleVoice}
                  className="subtitle-ctl subtitle-icon"
                  aria-label={voiceOn ? 'Mute Nova' : 'Unmute Nova'}
                  aria-keyshortcuts={VOICE_SHORTCUT}
                  title={voiceOn ? `Mute Nova (${VOICE_SHORTCUT})` : `Unmute Nova (${VOICE_SHORTCUT})`}
                >
                  {voiceOn ? (
                    <Volume2 size={15} aria-hidden="true" />
                  ) : (
                    <VolumeX size={15} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={dismiss}
                  className="subtitle-ctl subtitle-icon"
                  aria-label="Close"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
