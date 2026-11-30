/**
 * What a Viewer or a Member sees where an Owner or Admin can change something (S9.1.1). Arnav, 30 Nov 2026:
 * "every page read-only" (Viewers see every page, and the buttons that change things are greyed out with
 * this note) and, for Members, "Read-only, like a Viewer".
 * The server refuses the change on its own as well (the QuickBooks and Stripe disconnect routes).
 */
export const READ_ONLY_NOTE = 'Only an Owner or Admin can change this.';

export function ReadOnlyNote() {
  return <span className="text-xs text-muted">{READ_ONLY_NOTE}</span>;
}

/** "Disconnect": working for an Owner or Admin, greyed out with the note for everyone else. */
export function DisconnectButton({
  canManage,
  busy,
  onClick,
}: {
  canManage: boolean;
  busy: boolean;
  onClick: () => void;
}) {
  if (!canManage)
    return (
      <>
        <button type="button" className="cursor-not-allowed text-xs text-muted opacity-60" disabled>
          Disconnect
        </button>
        <ReadOnlyNote />
      </>
    );
  return (
    <button
      type="button"
      className="text-xs text-muted underline underline-offset-2 hover:text-ink"
      onClick={onClick}
      disabled={busy}
    >
      Disconnect
    </button>
  );
}
