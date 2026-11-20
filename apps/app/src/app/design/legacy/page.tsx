import type { Metadata } from 'next';
import { Gallery } from './gallery';

export const metadata: Metadata = {
  title: 'Earlier design system · StratiqAI',
  description: 'Every component and state of the StratiqAI design system.',
};

/** The earlier design-system gallery (S2.4.7, overnight run), kept until Arnav decides (S2.1.9). Nova's gallery is /design. */
export default function DesignGalleryPage() {
  return <Gallery />;
}
