'use client';
/** How StratiqAI looks to you (the redesign, step 6): the same two choices as the header's buttons, with a picture. */
import { useMode } from '@stratiq/ui/nova';
import { useNumbersHidden } from '@/components/nova/shell/hide-numbers-toggle';
import { Switch } from '@/components/nova/shell/switch';

const LOOKS = [
  { mode: 'light', name: 'Glass', words: 'Light and frosted' },
  { mode: 'dark', name: 'Nova', words: 'Dark, with Nova’s glow' },
] as const;

export function LookPicker() {
  const [mode, setMode] = useMode();
  return (
    <section className="panel card" aria-labelledby="look-heading">
      <h2 id="look-heading">Pick a look</h2>
      <p className="sub">It changes every page, straight away.</p>
      <div className="looks" role="group" aria-labelledby="look-heading">
        {LOOKS.map((l) => (
          <button
            key={l.mode}
            type="button"
            className="look"
            aria-pressed={mode === l.mode}
            onClick={() => setMode(l.mode)}
          >
            <span className={`mini ${l.mode}`} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <svg viewBox="0 0 100 40" preserveAspectRatio="none">
                <path d="M0,8 C30,4 45,22 62,24 S90,36 100,38" vectorEffect="non-scaling-stroke" />
              </svg>
            </span>
            <b>{l.name}</b>
            <small>{l.words}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function HideNumbers() {
  const [hidden, setHidden] = useNumbersHidden();
  return (
    <section className="panel card" aria-labelledby="hide-heading">
      <div className="opt">
        <div>
          <h2 id="hide-heading">Hide numbers</h2>
          <p className="sub">Blurs every amount, for when someone is looking over your shoulder.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={hidden}
          aria-labelledby="hide-heading"
          className="opt-switch"
          onClick={() => setHidden(!hidden)}
        >
          <Switch on={hidden} />
        </button>
      </div>
    </section>
  );
}
