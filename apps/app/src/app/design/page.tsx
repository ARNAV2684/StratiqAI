import type { Metadata } from 'next';
import { Gallery } from './gallery';

export const metadata: Metadata = {
  title: 'Design system · StratiqAI',
  description: 'Every component and state of the StratiqAI design system.',
};

/** The design-system gallery (S2.4.7): every component and state on one page. */
export default function DesignGalleryPage() {
  return <Gallery />;
}
