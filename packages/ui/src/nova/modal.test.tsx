// S9.5.3 (S9 piece F) · The older Modal's keyboard focus: it moves into the dialog on opening, Tab and
// Shift+Tab stay inside it, Escape closes it, and closing returns focus to what opened it.
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Modal } from './ui';

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button">Outside</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Disconnect Stripe?">
        <button type="button">Keep it</button>
        <button type="button">Disconnect</button>
      </Modal>
    </>
  );
}

describe('Modal focus', () => {
  it('moves focus in, keeps Tab inside, and gives it back on close', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep it' }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Disconnect' }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Disconnect' }));

    await user.keyboard('{Escape}');
    expect(document.activeElement).toBe(opener);
  });
});
