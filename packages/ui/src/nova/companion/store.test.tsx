import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const voice = vi.hoisted(() => ({ speak: vi.fn(() => new Promise<void>(() => {})), hush: vi.fn() }));
vi.mock('./voice', () => voice);

const { useNova, useVoiceActive, voiceActive } = await import('./store');
const { useVoiceShortcut } = await import('./useVoiceShortcut');

/** The review of 23 Dec 2026, item 01: Nova's voice follows Nova. */
const active = () => voiceActive(useNova.getState());
const line = { text: 'Cash lasts 12 months.' };

describe('Nova’s voice follows Nova', () => {
  beforeEach(() => {
    localStorage.clear();
    useNova.setState({ novaOn: true, voiceOn: true, line: null, queue: [], toasts: [] });
    voice.speak.mockClear();
    voice.hush.mockClear();
  });
  afterEach(() => useNova.getState().dismiss());

  it('turning Nova off stops the line she is saying and leaves the voice off, with no second click', () => {
    useNova.getState().say(line);
    expect(voice.speak).toHaveBeenCalledTimes(1);
    useNova.getState().toggleNova();
    expect(voice.hush).toHaveBeenCalled();
    expect(active()).toBe(false);
  });

  it('with Nova off, the voice switch and Shift+M change nothing and say nothing', () => {
    useNova.getState().toggleNova();
    useNova.getState().toggleVoice();
    expect(useNova.getState().voiceOn).toBe(true);
    expect(localStorage.getItem('stratiq-voice')).toBeNull();

    function Page() {
      useVoiceShortcut({ toast: true });
      return null;
    }
    render(<Page />);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'M', code: 'KeyM', shiftKey: true }));
    });
    expect(useNova.getState().voiceOn).toBe(true);
    expect(useNova.getState().toasts).toEqual([]);
  });

  it('a page opened with Nova remembered as off never speaks', () => {
    localStorage.setItem('stratiq-nova', 'off');
    useNova.getState().loadVoiceChoice();
    expect(active()).toBe(false);
    useNova.getState().brief([line]);
    expect(voice.speak).not.toHaveBeenCalled();
  });

  it('Nova back on brings back the voice choice the person had made, on or muted', () => {
    useNova.getState().toggleNova();
    useNova.getState().toggleNova();
    expect(active()).toBe(true);

    useNova.getState().toggleVoice();
    useNova.getState().toggleNova();
    useNova.getState().toggleNova();
    expect(active()).toBe(false);
  });

  it('a page that shows the voice reads the two together', () => {
    const Shown = () => <p>{useVoiceActive() ? 'on' : 'off'}</p>;
    const { container } = render(<Shown />);
    expect(container.textContent).toBe('on');
    act(() => useNova.getState().toggleNova());
    expect(container.textContent).toBe('off');
  });
});
