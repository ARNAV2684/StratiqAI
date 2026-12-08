import { ModeToggle } from '@stratiq/ui/nova';

/** The one-click switch between the app's two looks, by their names. */
export function LookToggle() {
  return <ModeToggle names={{ light: 'Glass', dark: 'Nova' }} />;
}
