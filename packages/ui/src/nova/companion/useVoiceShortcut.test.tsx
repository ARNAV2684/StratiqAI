import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useNova } from './store';
import { isVoiceShortcut, useVoiceShortcut } from './useVoiceShortcut';

/** Shift+M mutes Nova, and again turns her back on (Arnav, 5 Dec 2026). */
function Page({ toast = false }: { toast?: boolean }) {
  useVoiceShortcut({ toast });
  return (
    <div>
      <input aria-label="Question" />
      <textarea aria-label="Note" />
    </div>
  );
}

const press = (init: KeyboardEventInit, target: EventTarget = window) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
  });

const SHIFT_M = { key: 'M', code: 'KeyM', shiftKey: true };

describe('Shift+M switches Nova’s voice', () => {
  afterEach(() => {
    useNova.setState({ voiceOn: true, toasts: [] });
    localStorage.clear();
  });

  it('mutes Nova, remembers it, and unmutes on the next press', () => {
    render(<Page />);
    press(SHIFT_M);
    expect(useNova.getState().voiceOn).toBe(false);
    expect(localStorage.getItem('stratiq-voice')).toBe('off');
    press(SHIFT_M);
    expect(useNova.getState().voiceOn).toBe(true);
  });

  it('in the app, a toast says what changed and how to undo it', () => {
    render(<Page toast />);
    press(SHIFT_M);
    expect(useNova.getState().toasts.at(-1)?.text).toBe(
      'Nova’s voice is off. Press Shift+M to turn it back on.',
    );
  });

  it('does nothing while the founder types a capital M in a box', () => {
    const { getByLabelText } = render(<Page />);
    press(SHIFT_M, getByLabelText('Question'));
    press(SHIFT_M, getByLabelText('Note'));
    expect(useNova.getState().voiceOn).toBe(true);
  });

  it('ignores plain M, Ctrl+Shift+M and a held-down key', () => {
    render(<Page />);
    press({ key: 'm', code: 'KeyM' });
    press({ ...SHIFT_M, ctrlKey: true });
    press({ ...SHIFT_M, repeat: true });
    expect(useNova.getState().voiceOn).toBe(true);
  });

  it('reads the key, not the letter, so other keyboard layouts still work', () => {
    const e = new KeyboardEvent('keydown', { key: 'µ', code: 'KeyM', shiftKey: true });
    expect(isVoiceShortcut(e)).toBe(true);
  });
});
