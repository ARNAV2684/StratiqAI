// Dev-only bench for NovaOrb: every mood at hero size, plus the small sizes the mascot is used at.
import { useEffect, useState } from 'react';
import NovaOrb from '@/nova/NovaOrb';
import { novaPulse } from '@/nova/voice';
import { Segmented } from '@/components/ui';
import type { Mood } from '@/nova/store';

const MOODS: { id: Mood; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'speaking', label: 'Speaking' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'alert', label: 'Alert' },
];

export default function OrbPreview() {
  const [mood, setMood] = useState<Mood>('idle');

  // Fake word boundaries so "speaking" pulses without the voice engine.
  useEffect(() => {
    if (mood !== 'speaking') return;
    const id = setInterval(() => (novaPulse.value = 1), 180 + Math.random() * 120);
    return () => clearInterval(id);
  }, [mood]);

  return (
    <main className="grid min-h-dvh place-items-center bg-[#050508] p-lg text-[#f8fafc]">
      <div className="flex flex-col items-center gap-lg">
        <NovaOrb mood={mood} size={420} />
        <Segmented options={MOODS} value={mood} onChange={setMood} />
        <div className="flex items-end gap-lg">
          {[120, 64, 32].map((s) => (
            <figure key={s} className="flex flex-col items-center gap-2xs">
              <NovaOrb mood={mood} size={s} />
              <figcaption className="font-mono text-xs text-[#94a3b8]">{s}px</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </main>
  );
}
