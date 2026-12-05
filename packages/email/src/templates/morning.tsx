import { Button, Heading, Link, Section, Text } from '@react-email/components';
import type { CSSProperties } from 'react';
import { EmailButton, EmailLayout, emailStyles, novaColors, Signoff } from './layout';

/**
 * Nova's status colours (light mode) from `packages/ui/src/nova/styles/theme.css`, converted from
 * oklch to hex, as the layout's are (email apps ignore oklch):
 *   bad oklch(52% 0.17 25) #b63132 · bad-soft oklch(94.5% 0.03 25) #ffe6e3
 *   warn oklch(54% 0.14 70) #a15c00 · warn-soft oklch(93.5% 0.045 82) #f9e7c8
 *   ok oklch(50% 0.13 150) #137738 · ok-soft oklch(94.5% 0.04 150) #dbf5df
 */
const status = {
  bad: '#b63132',
  badSoft: '#ffe6e3',
  warn: '#a15c00',
  warnSoft: '#f9e7c8',
  ok: '#137738',
  okSoft: '#dbf5df',
} as const;

/** Only High and Medium items go in the morning email; Low stays on the list (checks.md, rule 3). */
export type MorningPriority = 'high' | 'medium';

export interface MorningItem {
  priority: MorningPriority;
  /** A short name for the problem, e.g. "Stripe isn't connected". */
  title: string;
  /** The catalogue's message (docs/engine/checks.md), filled from the saved run it was raised from. */
  message: string;
  /** Where the item's button goes, deep in the app: the item, or what "View records" opens. */
  url: string;
  /** The button's words. Without one: "View records". */
  action?: string;
}

/**
 * The date the money runs out, as the saved run has it (projected runway, the headline). Five cases,
 * kept apart (lesson E58): a month; cash never running out because the forecast turns cash-flow positive
 * (ADR-0101); cash lasting past the last month of the forecast; cash already at or below zero today
 * (Arnav, 4 Dec 2026: "Your cash is below zero today."); no date yet.
 */
export type MorningRunway =
  | { kind: 'until'; month: string }
  | { kind: 'positive'; month: string }
  | { kind: 'beyond'; month: string }
  | { kind: 'below_zero' }
  | { kind: 'unknown' };

export interface MorningEmailProps {
  companyName: string;
  founderFirstName?: string;
  /** Today in the company's own time zone, already written out: "Thursday, December 3". */
  dayLabel: string;
  /** The one headline number, already formatted from the saved run. The email works nothing out. */
  headline: { label: string; value: string };
  runway: MorningRunway;
  /** New High and Medium items only, most important first. The first is "One thing to watch". */
  items: MorningItem[];
  /** At most one good-news line (S13.5.2). */
  goodNews?: { message: string; url: string };
  /** The app, for the main button. */
  appUrl: string;
  /** Who gets this email, and turning it off (S13.3.3). */
  settingsUrl: string;
}

export const morningSubject = (p: Pick<MorningEmailProps, 'companyName' | 'items'>) => {
  const n = p.items.length;
  const what = n === 0 ? 'nothing new needs you' : n === 1 ? '1 thing needs you' : `${n} things need you`;
  return `Your morning at ${p.companyName}: ${what}`;
};

const PRIORITY_LABEL: Record<MorningPriority, string> = { high: 'High', medium: 'Medium' };

const s = {
  day: { ...emailStyles.muted, margin: '0 0 4px' },
  hello: { ...emailStyles.text, margin: '0 0 20px' },
  headlineBox: {
    backgroundColor: novaColors.paper,
    border: `1px solid ${novaColors.rule}`,
    borderRadius: '12px',
    margin: '0 0 24px',
    padding: '18px 20px',
  },
  headlineValue: {
    color: novaColors.ink,
    fontSize: '34px',
    fontWeight: 600,
    letterSpacing: '-0.03em',
    lineHeight: '40px',
    margin: '4px 0 6px',
  },
  runway: { color: novaColors.ink, fontSize: '15px', fontWeight: 600, lineHeight: '22px', margin: '0' },
  sectionLabel: { ...emailStyles.label, margin: '0 0 10px' },
  card: {
    border: `1px solid ${novaColors.rule}`,
    borderRadius: '12px',
    margin: '0 0 12px',
    padding: '16px 18px',
  },
  watchCard: {
    border: `1px solid ${novaColors.rule}`,
    borderRadius: '12px',
    margin: '0 0 24px',
    padding: '18px 20px',
  },
  pill: {
    borderRadius: '999px',
    display: 'inline-block',
    fontSize: '12px',
    fontWeight: 600,
    lineHeight: '18px',
    padding: '1px 10px',
  },
  itemTitle: {
    color: novaColors.ink,
    fontSize: '16px',
    fontWeight: 600,
    lineHeight: '22px',
    margin: '10px 0 6px',
  },
  itemText: { color: novaColors.ink, fontSize: '14px', lineHeight: '22px', margin: '0 0 14px' },
  itemButton: {
    backgroundColor: novaColors.card,
    border: `1px solid ${novaColors.accent}`,
    borderRadius: '10px',
    color: novaColors.accent,
    display: 'inline-block',
    fontSize: '14px',
    fontWeight: 600,
    padding: '9px 16px',
    textDecoration: 'none',
  },
  goodNews: {
    backgroundColor: status.okSoft,
    borderRadius: '12px',
    margin: '12px 0 24px',
    padding: '14px 18px',
  },
  goodNewsLabel: { ...emailStyles.label, color: status.ok, margin: '0 0 4px' },
  goodNewsText: { color: novaColors.ink, fontSize: '14px', lineHeight: '22px', margin: '0' },
  nothing: { ...emailStyles.text, margin: '0 0 24px' },
  settings: { ...emailStyles.muted, margin: '0 0 0' },
  link: { color: novaColors.accent, textDecoration: 'underline' },
} satisfies Record<string, CSSProperties>;

function pillStyle(priority: MorningPriority): CSSProperties {
  return priority === 'high'
    ? { ...s.pill, backgroundColor: status.badSoft, color: status.bad }
    : { ...s.pill, backgroundColor: status.warnSoft, color: status.warn };
}

function runwayLine(runway: MorningRunway): string {
  if (runway.kind === 'until') return `Your money lasts until ${runway.month}.`;
  if (runway.kind === 'positive')
    return `Your money doesn't run out on the forecast: you turn cash-flow positive by ${runway.month}.`;
  if (runway.kind === 'beyond') return `Your money lasts past ${runway.month}, the end of our forecast.`;
  if (runway.kind === 'below_zero') return 'Your cash is below zero today.';
  return "We don't have a runway date yet.";
}

function Item({ item, watch }: { item: MorningItem; watch?: boolean }) {
  return (
    <Section style={watch ? s.watchCard : s.card}>
      <span style={pillStyle(item.priority)}>{PRIORITY_LABEL[item.priority]}</span>
      <Text style={s.itemTitle}>{item.title}</Text>
      <Text style={s.itemText}>{item.message}</Text>
      <Button href={item.url} style={s.itemButton}>
        {item.action ?? 'View records'}
      </Button>
    </Section>
  );
}

/**
 * The morning email (S13.3.2, S13.5.4): one headline number, the runway date, one thing to watch, and
 * one button per item, each linking into the app. It is the layout of Nova's Wake notification
 * (S2.6.20) at email size. It places only words and figures it is given: every number comes from a
 * saved engine run (rule 6); the daily job (S13.3.1) fills it. Nova's written brief (S12.6) joins it
 * in Wave 5.
 */
export function MorningEmail(p: MorningEmailProps) {
  const [watch, ...rest] = p.items;
  const hello = p.founderFirstName ? `Good morning, ${p.founderFirstName}.` : 'Good morning.';
  const preview = watch
    ? `${runwayLine(p.runway)} One thing to watch: ${watch.title}.`
    : `${runwayLine(p.runway)} Nothing new needs you today.`;
  return (
    <EmailLayout
      preview={preview}
      footer={`You're getting this because you're on the morning email for ${p.companyName}.`}
    >
      <Text style={s.day}>{p.dayLabel}</Text>
      <Heading as="h1" style={emailStyles.heading}>
        {`Your morning at ${p.companyName}`}
      </Heading>
      <Text style={s.hello}>{hello}</Text>

      <Section style={s.headlineBox}>
        <Text style={emailStyles.label}>{p.headline.label}</Text>
        <Text style={s.headlineValue}>{p.headline.value}</Text>
        <Text style={s.runway}>{runwayLine(p.runway)}</Text>
      </Section>

      {watch ? (
        <>
          <Text style={s.sectionLabel}>One thing to watch</Text>
          <Item item={watch} watch />
        </>
      ) : (
        <Text style={s.nothing}>Nothing new needs you today.</Text>
      )}

      {rest.length > 0 && (
        <>
          <Text style={s.sectionLabel}>Also new today</Text>
          {rest.map((item) => (
            <Item key={`${item.title}|${item.url}`} item={item} />
          ))}
        </>
      )}

      {p.goodNews && (
        <Section style={s.goodNews}>
          <Text style={s.goodNewsLabel}>Good news</Text>
          <Text style={s.goodNewsText}>
            {p.goodNews.message}{' '}
            <Link href={p.goodNews.url} style={s.link}>
              See it
            </Link>
          </Text>
        </Section>
      )}

      <EmailButton href={p.appUrl}>Open StratiqAI</EmailButton>
      <Text style={s.settings}>
        {'Change who gets this email, or turn it off, in '}
        <Link href={p.settingsUrl} style={s.link}>
          email settings
        </Link>
        .
      </Text>
      <Signoff />
    </EmailLayout>
  );
}
