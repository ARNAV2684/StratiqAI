import { Check } from 'lucide-react';
import { EarlyAccessForm } from '@/components/early-access-form';
import { pageMetadata } from '@/lib/metadata';
import { planFromQuery } from '@/lib/plans';
import { site } from '@/lib/site';

export const metadata = pageMetadata({
  title: 'Get early access',
  description: 'Tell us about your company and a person from our team will reply. No card needed to apply.',
  path: '/early-access',
});

export default async function EarlyAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[]; email?: string | string[] }>;
}) {
  // ?plan= comes from the pricing page (and from old links, which used "design" and "earlybird").
  const query = await searchParams;
  const initialPlan = planFromQuery(query.plan);
  // ?email= comes from the field in Home's hero (S2.7.7); it only fills the box, the form still checks it.
  const email = typeof query.email === 'string' ? query.email.trim().slice(0, 254) : '';

  return (
    <section className="section">
      <div className="container-page grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <h1 className="h-display">Get early access</h1>
          <p className="lead mt-lg text-ink-2">
            Tell us a little about your company. A person from our team will reply by email.
          </p>
          <ul className="mt-lg space-y-sm text-ink">
            <li className="flex items-start gap-xs">
              <Check size={18} aria-hidden="true" className="mt-[3px] shrink-0 text-ok" /> No card needed to
              apply.
            </li>
            <li className="flex items-start gap-xs">
              <Check size={18} aria-hidden="true" className="mt-[3px] shrink-0 text-ok" /> We only use your
              details to reply to you.
            </li>
            <li className="flex items-start gap-xs">
              <Check size={18} aria-hidden="true" className="mt-[3px] shrink-0 text-ok" />
              <span>
                Prefer email? Write to{' '}
                <a className="link" href={`mailto:${site.contactEmail}`}>
                  {site.contactEmail}
                </a>
                .
              </span>
            </li>
          </ul>
        </div>

        <EarlyAccessForm initialPlan={initialPlan} initialEmail={email} contactEmail={site.contactEmail} />
      </div>
    </section>
  );
}
