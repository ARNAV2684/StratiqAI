import { describe, expect, it } from 'vitest';
import { renderEmail, templates } from './index';
import type { MorningEmailProps } from './morning';

/**
 * The morning email (S13.3.2, S13.5.4). Every value below is made up for the test: the template only
 * places the words and figures it is given, so each expectation is the input it was handed (never a
 * figure from memory, lessons E52 and E53).
 */
const base: MorningEmailProps = {
  companyName: 'Example Robotics',
  founderFirstName: 'Sam',
  dayLabel: 'Thursday, December 3',
  headline: { label: 'Available Cash', value: '$412,380.17' },
  runway: { kind: 'until', month: 'August 2027' },
  items: [
    {
      priority: 'high',
      title: "Stripe isn't connected",
      message:
        "Stripe isn't connected any more, so your numbers stop updating. They still show what we read on December 1.",
      url: 'http://localhost:3000/settings/connections',
      action: 'Reconnect Stripe',
    },
    {
      priority: 'medium',
      title: 'Possible duplicate payment',
      message:
        'Two payments to Example Cloud Co of $1,200.00, 3 days apart (November 4 and November 7). If one is a mistake, your spending is $1,200.00 too high.',
      url: 'http://localhost:3000/action-required/sample-2',
    },
  ],
  goodNews: {
    message: 'Example Hosting fell $310.00 in November.',
    url: 'http://localhost:3000/spending',
  },
  appUrl: 'http://localhost:3000/command',
  settingsUrl: 'http://localhost:3000/settings/notifications',
};

describe('the morning email', () => {
  it('is in the catalogue with made-up sample values', () => {
    expect(templates.morning.description).toMatch(/morning/i);
    expect(templates.morning.sample.companyName).toBe('Example Robotics');
  });

  it('leads with one headline number and the runway date', async () => {
    const email = await renderEmail('morning', base);
    expect(email.text).toContain('Available Cash');
    expect(email.text).toContain('$412,380.17');
    expect(email.text).toContain('Your money lasts until August 2027 if past growth continues.');
    expect(email.text).toContain('Good morning, Sam.');
    expect(email.text).toContain('Thursday, December 3');
  });

  it('puts the first item under "One thing to watch", and every item gets its own button', async () => {
    const email = await renderEmail('morning', base);
    const watch = email.text.indexOf('One thing to watch');
    const first = email.text.indexOf("Stripe isn't connected any more");
    const second = email.text.indexOf('Two payments to Example Cloud Co');
    expect(watch).toBeGreaterThan(-1);
    expect(first).toBeGreaterThan(watch);
    expect(second).toBeGreaterThan(first);
    expect(email.html).toContain('href="http://localhost:3000/settings/connections"');
    expect(email.html).toContain('href="http://localhost:3000/action-required/sample-2"');
    expect(email.text).toContain('Reconnect Stripe');
    // An item without its own action label gets "View records".
    expect(email.text).toContain('View records');
  });

  it('labels each item with its priority', async () => {
    const email = await renderEmail('morning', base);
    expect(email.text).toMatch(/High/);
    expect(email.text).toMatch(/Medium/);
  });

  it('shows at most one good-news line, and none when there is none', async () => {
    const withGood = await renderEmail('morning', base);
    expect(withGood.text).toContain('Example Hosting fell $310.00 in November.');
    const { goodNews: _omit, ...noGood } = base;
    const without = await renderEmail('morning', noGood);
    expect(without.text).not.toContain('Good news');
  });

  it('counts the new items in the subject', async () => {
    expect((await renderEmail('morning', base)).subject).toBe(
      'Your morning at Example Robotics: 2 things need you',
    );
    expect((await renderEmail('morning', { ...base, items: base.items.slice(0, 1) })).subject).toBe(
      'Your morning at Example Robotics: 1 thing needs you',
    );
  });

  it('says plainly when nothing new needs the founder (the daily summary a founder can opt in to)', async () => {
    const email = await renderEmail('morning', { ...base, items: [] });
    expect(email.subject).toBe('Your morning at Example Robotics: nothing new needs you');
    expect(email.text).toContain('Nothing new needs you today.');
    expect(email.text).not.toContain('One thing to watch');
  });

  it('tells "lasts past the forecast" apart from "no runway date yet" (lesson E58)', async () => {
    const beyond = await renderEmail('morning', {
      ...base,
      runway: { kind: 'beyond' },
    });
    expect(beyond.text).toContain('Your money lasts 24+ months if past growth continues.');
    // ADR-0101: it turns cash-flow positive. Never "never runs out" (the review of 23 Dec 2026).
    const positive = await renderEmail('morning', {
      ...base,
      runway: { kind: 'positive', month: 'October 2027' },
    });
    expect(positive.text).toContain(
      'Your money lasts 24+ months if past growth continues. You turn cash-flow positive by October 2027.',
    );
    const until = await renderEmail('morning', { ...base, runway: { kind: 'until', month: 'May 2027' } });
    expect(until.text).toContain('Your money lasts until May 2027 if past growth continues.');
    const unknown = await renderEmail('morning', { ...base, runway: { kind: 'unknown' } });
    expect(unknown.text).not.toContain('Your money lasts');
    expect(unknown.text).toContain("We don't have a runway date yet.");
  });

  it('says plainly when cash is already below zero (Arnav, 4 Dec 2026)', async () => {
    const below = await renderEmail('morning', { ...base, runway: { kind: 'below_zero' } });
    expect(below.text).toContain('Your cash is below zero today.');
    expect(below.text).not.toContain('Your money lasts');
    expect(below.text).not.toContain("We don't have a runway date yet.");
  });

  it('greets without a name when there is none', async () => {
    const { founderFirstName: _omit, ...noName } = base;
    expect((await renderEmail('morning', noName)).text).toContain('Good morning.');
  });

  it('links to the app and to the email settings, and is signed by the StratiqAI team', async () => {
    const email = await renderEmail('morning', base);
    expect(email.html).toContain('href="http://localhost:3000/command"');
    expect(email.html).toContain('href="http://localhost:3000/settings/notifications"');
    expect(email.text).toContain('The StratiqAI team');
  });

  it('escapes names and messages from the books, so a vendor name can never inject markup', async () => {
    const email = await renderEmail('morning', {
      ...base,
      companyName: 'A & B <b>Co</b>',
      items: [{ ...base.items[1]!, message: 'Two payments to <script>alert(1)</script> of $5.00' }],
    });
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
  });
});
