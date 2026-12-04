// S12.2.2 · "Want me to remember that?" in the chat: it looks once when an answer arrives and once more a few
// seconds later, never more (coordinator, 4 Dec 2026), and draws nothing until there is a suggestion of this
// person's from this chat: no empty box, no error over the chat.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChatSuggestions, LOOK_AFTER_MS } from './chat-suggestions';

describe('ChatSuggestions', () => {
  it('looks at once, then one re-check a few seconds later: no open-ended polling', () => {
    expect(LOOK_AFTER_MS).toEqual([0, 5000]);
  });

  it('draws nothing before any suggestion arrives, and nothing without a chat', () => {
    expect(renderToString(<ChatSuggestions conversationId="c-1" answered={1} />)).toBe('');
    expect(renderToString(<ChatSuggestions conversationId={null} answered={0} />)).toBe('');
  });
});
