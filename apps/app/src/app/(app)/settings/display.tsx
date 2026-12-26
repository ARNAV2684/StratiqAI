'use client';
/** How StratiqAI looks to you (the redesign, step 6): the same two choices as the header's buttons, with a picture. */
import { useMode } from '@stratiq/ui/nova';
import { useBackgroundGraphics } from '@/components/look/use-background';
import { useNumbersHidden } from '@/components/nova/shell/hide-numbers-toggle';
import { Switch } from '@/components/nova/shell/switch';

const LOOKS = [
  { mode: 'light', name: 'Glass', words: 'Light and frosted', plain: 'Plain white' },
  { mode: 'dark', name: 'Nova', words: 'Dark, with Nova’s glow', plain: 'Plain near-black' },
] as const;

export function LookPicker() {
  const [mode, setMode] = useMode();
  const [graphics, setGraphics] = useBackgroundGraphics();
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
            <small>{graphics ? l.words : l.plain}</small>
          </button>
        ))}
      </div>
      {/* Anshuman's review, 23 Dec 2026, item 07: beside the light and dark choice, and remembered like it. */}
      <div className="opt mt-md">
        <div>
          <h3 id="graphics-heading">Background graphics</h3>
          <p className="sub">Off gives a plain white or near-black page, with no moving smoke or blur.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={graphics}
          aria-labelledby="graphics-heading"
          className="opt-switch"
          onClick={() => setGraphics(!graphics)}
        >
          <Switch on={graphics} />
        </button>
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
