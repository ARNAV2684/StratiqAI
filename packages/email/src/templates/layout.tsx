import { Body, Button, Container, Head, Hr, Html, Preview, Section, Text } from '@react-email/components';
import type { CSSProperties, ReactNode } from 'react';

/**
 * The frame every StratiqAI email shares, in Nova's look (S3.5.1, Arnav 23 Nov 2026: "Nova's look").
 *
 * Email apps ignore stylesheets, CSS variables and oklch colours, so the look is written inline here
 * as plain hex. Each value is Nova's light-mode ("Paper") token from
 * `packages/ui/src/nova/styles/theme.css`, converted from oklch:
 *   paper #f5f8fb · ink #111419 · muted #535861 · rule #d6dbe1 · accent #1f5ed9 · accent-soft #ddecff
 *   nova #5cc5f7 (the orb) · nova-ink #1957bb
 * Nova's font (Host Grotesk) is listed first and shows where it is installed; elsewhere the system font.
 */
export const novaColors = {
  paper: '#f5f8fb',
  card: '#ffffff',
  ink: '#111419',
  muted: '#535861',
  rule: '#d6dbe1',
  accent: '#1f5ed9',
  accentInk: '#ffffff',
  accentSoft: '#ddecff',
  nova: '#5cc5f7',
  novaInk: '#1957bb',
} as const;

const font =
  "'Host Grotesk', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export const emailStyles = {
  body: {
    backgroundColor: novaColors.paper,
    color: novaColors.ink,
    fontFamily: font,
    margin: 0,
    padding: '32px 12px',
  },
  container: {
    backgroundColor: novaColors.card,
    border: `1px solid ${novaColors.rule}`,
    borderRadius: '16px',
    margin: '0 auto',
    maxWidth: '520px',
    padding: '32px',
  },
  brandRow: { margin: '0 0 28px' },
  orb: {
    backgroundColor: novaColors.nova,
    border: `3px solid ${novaColors.accentSoft}`,
    borderRadius: '50%',
    display: 'inline-block',
    height: '12px',
    margin: '0 8px 0 0',
    verticalAlign: 'middle',
    width: '12px',
  },
  brand: {
    color: novaColors.ink,
    display: 'inline-block',
    fontSize: '16px',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    verticalAlign: 'middle',
  },
  heading: {
    color: novaColors.ink,
    fontSize: '24px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    lineHeight: '30px',
    margin: '0 0 16px',
  },
  text: { color: novaColors.ink, fontSize: '15px', lineHeight: '24px', margin: '0 0 14px' },
  muted: { color: novaColors.muted, fontSize: '13px', lineHeight: '20px', margin: '0 0 8px' },
  button: {
    backgroundColor: novaColors.accent,
    borderRadius: '10px',
    color: novaColors.accentInk,
    display: 'inline-block',
    fontSize: '15px',
    fontWeight: 600,
    padding: '12px 20px',
    textDecoration: 'none',
  },
  buttonRow: { margin: '8px 0 22px' },
  hr: { borderColor: novaColors.rule, margin: '24px 0 16px' },
  label: {
    color: novaColors.muted,
    fontSize: '12px',
    letterSpacing: '0.04em',
    margin: '0',
    textTransform: 'uppercase',
  },
  value: { color: novaColors.ink, fontSize: '15px', lineHeight: '22px', margin: '0 0 12px' },
  step: { color: novaColors.ink, fontSize: '15px', lineHeight: '24px', margin: '0 0 8px' },
  stepNumber: { color: novaColors.novaInk, fontWeight: 600 },
  signoff: { color: novaColors.ink, fontSize: '15px', lineHeight: '24px', margin: '20px 0 0' },
} satisfies Record<string, CSSProperties>;

/** Who signs a founder's account emails (Arnav, 23 Nov 2026: "The StratiqAI team"). */
export const SIGNOFF = 'The StratiqAI team';

export function EmailLayout({
  preview,
  children,
  footer = 'StratiqAI · Your numbers, your runway, your AI CFO.',
}: {
  /** The line an inbox shows next to the subject. */
  preview: string;
  children: ReactNode;
  footer?: string;
}) {
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={emailStyles.body}>
        <Container style={emailStyles.container}>
          <Section style={emailStyles.brandRow}>
            {/* Nova's orb, drawn as a small circle: an image would be blocked by most inboxes. */}
            <span style={emailStyles.orb} aria-hidden="true" />
            <span style={emailStyles.brand}>StratiqAI</span>
          </Section>
          <Section>{children}</Section>
          <Hr style={emailStyles.hr} />
          <Text style={emailStyles.muted}>{footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}

/** The one button an email may have. */
export function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section style={emailStyles.buttonRow}>
      <Button href={href} style={emailStyles.button}>
        {children}
      </Button>
    </Section>
  );
}

/** "The StratiqAI team", at the end of a founder's email. */
export function Signoff() {
  return <Text style={emailStyles.signoff}>{SIGNOFF}</Text>;
}
