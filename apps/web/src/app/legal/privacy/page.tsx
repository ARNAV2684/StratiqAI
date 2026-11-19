import { LegalPage } from '@/components/legal-page';
import { pageMetadata } from '@/lib/metadata';
import { site } from '@/lib/site';

export const metadata = pageMetadata({
  title: 'Privacy policy',
  description: 'Draft. How StratiqAI handles personal data.',
  path: '/legal/privacy',
  noindex: true,
});

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p>
        This page will explain what personal data {site.name} collects, why, who handles it for us, how long
        we keep it, and the choices you have. It will include the list of subprocessors.
      </p>
      <p>
        What is true of this website today: the only personal details it collects are the ones you type into
        the early-access form. We use them to reply to you about {site.name}.
      </p>
    </LegalPage>
  );
}
