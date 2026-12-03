/**
 * Why a what-if couldn't be tried or saved, as a list a screen reader reads out. The live region (`role="alert"`)
 * is a box that is always on the page, around the list; the list itself stays a plain list. A `<ul>` with a role
 * is no longer a list, so its items would fail the accessibility check (`listitem`, found 3 Dec 2026), and a
 * live region already on the page is announced more surely than one that appears with its text.
 */
import { Figures } from '@stratiq/ui/nova';

export function Problems({ problems }: { problems: readonly string[] }) {
  return (
    <div role="alert">
      {problems.length > 0 && (
        <ul className="mt-sm space-y-2xs text-sm text-bad">
          {problems.map((p) => (
            <li key={p}>
              <Figures text={p} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
