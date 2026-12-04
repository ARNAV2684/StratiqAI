// S12.4.2 · "Pause memory" on the Memory page (Arnav, 4 Dec 2026: "Both", "The whole company"): the state,
// who last switched it and the day, and a button only for those who may change memories.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { dayLong } from '@stratiq/ui/nova';
import { ON_WORDS, PAUSE, PAUSED_WORDS, PauseSwitch, RESUME, pausedLine } from './pause-switch';

const html = (p: Parameters<typeof PauseSwitch>[0]) => renderToString(<PauseSwitch {...p} />);
const none = () => {};

describe('PauseSwitch', () => {
  it('on and never switched: says it is on, offers to pause, names nobody', () => {
    const out = html({ paused: false, pause: null, canEdit: true, onChanged: none });
    expect(out).toContain(ON_WORDS);
    expect(out).toContain(PAUSE);
    expect(out).not.toContain(RESUME);
    expect(out).not.toContain(' by ');
  });

  it('paused: says what that means, who paused it and the day, and offers to turn it back on', () => {
    const pause = { paused: true, by: 'A. B.', on: '2026-12-04' };
    const out = html({ paused: true, pause, canEdit: true, onChanged: none });
    expect(out).toContain(PAUSED_WORDS);
    expect(out).toContain(RESUME);
    expect(out).toContain(`Paused by A. B. on ${dayLong('2026-12-04')}.`);
  });

  it('turned back on shows who and when', () => {
    expect(pausedLine({ paused: false, by: 'A. B.', on: '2026-12-04' })).toBe(
      `Turned back on by A. B. on ${dayLong('2026-12-04')}.`,
    );
    expect(pausedLine(null)).toBeNull();
  });

  it('a viewer sees the state but no button', () => {
    const out = html({ paused: true, pause: null, canEdit: false, onChanged: none });
    expect(out).toContain(PAUSED_WORDS);
    expect(out).not.toContain('<button');
  });
});
