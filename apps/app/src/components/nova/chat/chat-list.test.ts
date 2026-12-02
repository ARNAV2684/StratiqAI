// S11.4.1 (found in its test run, 2 Dec 2026) · Deleting a chat changes the list at once, and Undo puts the
// chat back in its place, newest first, before the server answers.
import { describe, expect, it } from 'vitest';
import type { ChatSummary } from '@/lib/nova/chat-types';
import { withChat, withoutChat } from './chat-provider';

const chat = (id: string, lastMessageAt: string): ChatSummary => ({ id, title: `Chat ${id}`, lastMessageAt });

const a = chat('a', '2026-12-02T10:00:00Z');
const b = chat('b', '2026-12-02T09:00:00Z');
const c = chat('c', '2026-12-01T12:00:00Z');

describe('the chat list on delete and Undo', () => {
  it('a deleted chat leaves the list; the others keep their order', () => {
    expect(withoutChat([a, b, c], 'b')).toEqual([a, c]);
    expect(withoutChat([a, c], 'b')).toEqual([a, c]);
  });

  it('Undo puts the chat back where it was, newest first, and never twice', () => {
    expect(withChat([a, c], b)).toEqual([a, b, c]);
    expect(withChat([b, c], a)).toEqual([a, b, c]);
    const back = withChat([a, b, c], b);
    expect(back.filter((x) => x.id === 'b')).toHaveLength(1);
  });
});
