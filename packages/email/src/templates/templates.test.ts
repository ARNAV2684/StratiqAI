import { describe, it, expect } from 'vitest';
import { renderEmail, renderSample, templateNames, templates } from './index';

describe('email templates', () => {
  it.each(templateNames)('%s renders a subject, HTML and plain text from its sample', async (name) => {
    const email = await renderSample(name);
    expect(email.subject.length).toBeGreaterThan(5);
    expect(email.html).toContain('<html');
    expect(email.html).toContain('StratiqAI');
    expect(email.text.length).toBeGreaterThan(20);
    expect(email.text).not.toContain('<');
    expect(templates[name].description.length).toBeGreaterThan(10);
  });

  it('the lead alert carries the details and the admin link', async () => {
    const email = await renderEmail('lead-alert', {
      name: 'Ada Example',
      workEmail: 'ada@example.com',
      company: 'Example Co',
      stage: 'Series A',
      loiInterest: false,
      adminUrl: 'http://localhost:3000/admin/leads/abc',
    });
    expect(email.subject).toBe('New early-access request: Ada Example at Example Co');
    expect(email.html).toContain('ada@example.com');
    expect(email.html).toContain('href="http://localhost:3000/admin/leads/abc"');
    expect(email.text).toContain('Series A');
    // Optional answers that were not given leave no empty rows behind.
    expect(email.html).not.toContain('How they heard about us');
  });

  it('escapes what a visitor typed, so a form can never inject markup into an email', async () => {
    const email = await renderEmail('lead-alert', {
      name: '<script>alert(1)</script>',
      workEmail: 'x@example.com',
      company: 'A & B <b>Co</b>',
      stage: 'Seed',
      loiInterest: false,
      challenge: '<img src=x onerror=alert(1)>',
      adminUrl: 'http://localhost:3000/admin/leads/abc',
    });
    expect(email.html).not.toContain('<script>');
    expect(email.html).not.toContain('<img src=x');
    expect(email.html).toContain('&lt;script&gt;');
  });

  it('the thank-you greets by first name and promises nothing it should not', async () => {
    const email = await renderEmail('lead-thank-you', { name: '  Ada   Example ', company: 'Example Co' });
    expect(email.html).toContain('Thanks, Ada.');
    expect(email.text).toContain('Example Co');
    expect(email.text).not.toMatch(/\$\d/);
  });
});
