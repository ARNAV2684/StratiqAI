import { LegalPage } from '@/components/legal-page';
import { pageMetadata } from '@/lib/metadata';
import { site } from '@/lib/site';

export const metadata = pageMetadata({
  title: 'Terms of service',
  description: 'Draft. The terms for using StratiqAI.',
  path: '/legal/terms',
  noindex: true,
});

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service">
      <p>
        This page will set out the terms for using {site.name}: what we provide, what we ask of you, billing,
        and how either side can end the agreement.
      </p>
      <p>
        What is true today: {site.name} is in early access. Sending the early-access form does not create a
        contract or a charge. Terms are agreed with each company before it starts using the product.
      </p>
    </LegalPage>
  );
}
