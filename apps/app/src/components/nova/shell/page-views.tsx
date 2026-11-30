'use client';
/**
 * S9.5.5 · Counts a page opened, and whether the visit came from an email or on the founder's own. Sends
 * nothing while analytics is off (no key). Renders nothing.
 */
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { track, visitSource } from '@/lib/analytics/events';

export function PageViews() {
  const path = usePathname();
  const params = useSearchParams();
  useEffect(() => {
    track({ name: 'page_viewed', page: path, source: visitSource(params) });
    // One event per page opened; a change of range or compare isn't a new page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return null;
}
