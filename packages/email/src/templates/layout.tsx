import { Body, Button, Container, Head, Html, Preview, Section, Text } from '@react-email/components';
import type { CSSProperties, ReactNode } from 'react';

/**
 * The frame every StratiqAI email shares. It copies the app's signed-out page (`(auth)/layout.tsx`), the
 * page an invite or a password reset opens: Nova's orb and the name, one rounded card, one line under it
 * (Arnav, 24 Dec 2026: "redesign them according to our theme and pages").
 *
 * Email apps ignore stylesheets, CSS variables and see-through colours, so the look is written inline here
 * as plain hex. Each value is a light-mode token of `packages/ui/src/nova/styles/glass.css`; where the token
 * is see-through, it is that colour laid over the sheet. `layout.test.ts` holds the solid ones to the file.
 * The app's font (Onest) is listed first and shows where it is installed; elsewhere the system font.
 */
export const emailColors = {
  page: '#e4e5ea',
  sheet: '#f6f7fa',
  sheetEdge: '#ffffff',
  /** A box inside the card: ink at 6%. */
  well: '#e9eaed',
  ink: '#1c1c1e',
  /** Quiet text on the card, and a step darker on the page behind it. */
  muted: '#55555d',
  mutedOnPage: '#45454c',
  rule: '#dadbdd',
  accent: '#1d55ff',
  accentInk: '#ffffff',
  novaInk: '#163fc0',
  ok: '#163fc0',
  okSoft: '#dee5fb',
  bad: '#ad1836',
  badSoft: '#f1dee4',
  warn: '#44444a',
  warnSoft: '#e5e6e8',
} as const;

const font =
  "Onest, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export const emailStyles = {
  /** The app's two soft glows. Where an email app can't draw them, the plain page colour shows. */
  body: {
    backgroundColor: emailColors.page,
    backgroundImage:
      'radial-gradient(60% 420px at 8% 0px, #a5b8f4, rgba(165,184,244,0) 72%), radial-gradient(50% 380px at 96% 120px, #b4dcf6, rgba(180,220,246,0) 72%)',
    backgroundRepeat: 'no-repeat',
    color: emailColors.ink,
    fontFamily: font,
    margin: 0,
    padding: '40px 12px',
  },
  container: { margin: '0 auto', maxWidth: '480px' },
  brandRow: { margin: '0 0 24px', textAlign: 'center' },
  /** Nova's still orb (`OrbStill.tsx`), drawn with colours: most inboxes block pictures. */
  orb: {
    backgroundColor: '#5cc5f7',
    backgroundImage: 'radial-gradient(circle at 38% 34%, #d6f8ff 0%, #5cc5f7 34%, #3093db 68%, #2460b7 100%)',
    borderRadius: '50%',
    display: 'inline-block',
    height: '56px',
    lineHeight: '56px',
    width: '56px',
  },
  brand: {
    color: emailColors.ink,
    fontSize: '18px',
    fontWeight: 500,
    letterSpacing: '-0.02em',
    lineHeight: '24px',
    margin: '10px 0 0',
    textAlign: 'center',
  },
  card: {
    backgroundColor: emailColors.sheet,
    border: `1px solid ${emailColors.sheetEdge}`,
    borderRadius: '28px',
    boxShadow: '0 24px 44px -34px rgba(28,28,30,0.6)',
    padding: '30px 28px',
  },
  heading: {
    color: emailColors.ink,
    fontSize: '24px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    lineHeight: '30px',
    margin: '0 0 12px',
  },
  text: { color: emailColors.ink, fontSize: '15px', lineHeight: '24px', margin: '0 0 14px' },
  muted: { color: emailColors.muted, fontSize: '13px', lineHeight: '20px', margin: '0 0 8px' },
  button: {
    backgroundColor: emailColors.accent,
    borderRadius: '999px',
    color: emailColors.accentInk,
    display: 'inline-block',
    fontSize: '15px',
    fontWeight: 600,
    padding: '12px 22px',
    textDecoration: 'none',
  },
  buttonRow: { margin: '8px 0 22px' },
  label: { color: emailColors.muted, fontSize: '13px', lineHeight: '20px', margin: '0' },
  value: { color: emailColors.ink, fontSize: '15px', lineHeight: '22px', margin: '0 0 12px' },
  step: { color: emailColors.ink, fontSize: '15px', lineHeight: '24px', margin: '0 0 8px' },
  stepNumber: { color: emailColors.novaInk, fontWeight: 600 },
  signoff: { color: emailColors.ink, fontSize: '15px', lineHeight: '24px', margin: '20px 0 0' },
  underCard: {
    color: emailColors.mutedOnPage,
    fontSize: '13px',
    lineHeight: '20px',
    margin: '24px 16px 0',
    textAlign: 'center',
  },
  footer: {
    color: emailColors.mutedOnPage,
    fontSize: '12px',
    lineHeight: '18px',
    margin: '8px 16px 0',
    textAlign: 'center',
  },
} satisfies Record<string, CSSProperties>;

/** Who signs a founder's account emails (Arnav, 23 Nov 2026: "The StratiqAI team"). */
export const SIGNOFF = 'The StratiqAI team';

/** The line under the card on the app's signed-out pages. */
export const TRUST_LINE = 'Nova reads your numbers. It never changes your books.';

export function EmailLayout({
  preview,
  children,
  footer,
}: {
  /** The line an inbox shows next to the subject. */
  preview: string;
  children: ReactNode;
  /** Why this person got this email. */
  footer: string;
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
            <span style={emailStyles.orb} aria-hidden="true">
              &nbsp;
            </span>
            <Text style={emailStyles.brand}>StratiqAI</Text>
          </Section>
          <Section style={emailStyles.card}>{children}</Section>
          <Text style={emailStyles.underCard}>{TRUST_LINE}</Text>
          <Text style={emailStyles.footer}>{footer}</Text>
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
