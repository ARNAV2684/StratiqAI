'use client';

import { useState } from 'react';
import { buttonQuiet } from './styles';

/** A link to share by hand: shown in full, so it can be selected when the browser blocks the clipboard. */
export function CopyLink({ url }: { url: string }) {
  const [said, setSaid] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setSaid('Link copied.');
    } catch {
      setSaid('Your browser blocked copying. Select the link instead.');
    }
  };
  return (
    <span className="mt-2xs block">
      <span className="select-all break-all text-ink">{url}</span>{' '}
      <button type="button" onClick={copy} className={buttonQuiet}>
        Copy link
      </button>{' '}
      <span role="status">{said}</span>
    </span>
  );
}
