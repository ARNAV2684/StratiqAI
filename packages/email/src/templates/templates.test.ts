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

  it('the welcome gives the owner what happens next, and a teammate a shorter note', async () => {
    const owner = await renderEmail('welcome', {
      companyName: 'Example Co',
      isOwner: true,
      appUrl: 'http://localhost:3000/',
    });
    expect(owner.subject).toBe("You're in: Example Co on StratiqAI");
    expect(owner.text).toContain('Connect QuickBooks and Stripe');
    expect(owner.html).toContain('href="http://localhost:3000/"');
    const teammate = await renderEmail('welcome', {
      companyName: 'Example Co',
      isOwner: false,
      appUrl: 'http://localhost:3000/',
    });
    expect(teammate.text).toContain("You've joined Example Co");
    expect(teammate.text).not.toContain('Connect QuickBooks');
  });

  it('every founder-facing email is signed by the StratiqAI team (Arnav, 23 Nov 2026)', async () => {
    for (const name of [
      'invite',
      'added-to-company',
      'password-reset',
      'welcome',
      'books-ready',
      'lead-thank-you',
    ] as const) {
      expect((await renderSample(name)).text).toContain('The StratiqAI team');
    }
  });

  it('the invite and reset carry their one-time link on the button', async () => {
    const invite = await renderEmail('invite', { setPasswordUrl: 'https://app.example/confirm?x=1' });
    expect(invite.html).toContain('href="https://app.example/confirm?x=1"');
    const reset = await renderEmail('password-reset', { resetUrl: 'https://app.example/reset?y=2' });
    expect(reset.html).toContain('href="https://app.example/reset?y=2"');
  });

  it('the "added to a company" email names the company and role, and its link carries no token (SEC2.E)', async () => {
    const email = await renderEmail('added-to-company', {
      companyName: 'Acme',
      roleLabel: 'Advisor (CFO)',
      acceptUrl: 'https://app.example/accept-invites',
    });
    expect(email.subject).toBe("You're invited to Acme on StratiqAI");
    expect(email.text).toContain('as Advisor (CFO)');
    expect(email.html).toContain('href="https://app.example/accept-invites"');
    expect(email.html).not.toMatch(/token|code=/i);
  });
});
