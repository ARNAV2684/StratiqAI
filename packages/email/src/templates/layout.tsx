import { Body, Container, Head, Hr, Html, Preview, Section, Text } from '@react-email/components';
import type { CSSProperties, ReactNode } from 'react';

/**
 * The frame every StratiqAI email shares. Email clients ignore stylesheets and CSS variables, so
 * the look is written inline here. The values follow the design tokens (`packages/ui/src/tokens.css`).
 */
export const emailStyles = {
  body: {
    backgroundColor: '#fafaf9',
    color: '#1c1917',
    fontFamily:
      "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    margin: 0,
    padding: '24px 0',
  },
  container: {
    backgroundColor: '#ffffff',
    border: '1px solid #e7e5e4',
    borderRadius: '10px',
    margin: '0 auto',
    maxWidth: '520px',
    padding: '28px',
  },
  brand: { fontSize: '16px', fontWeight: 600, margin: '0 0 20px' },
  heading: { fontSize: '20px', fontWeight: 600, lineHeight: '28px', margin: '0 0 12px' },
  text: { fontSize: '14px', lineHeight: '22px', margin: '0 0 12px' },
  muted: { color: '#6b6560', fontSize: '12px', lineHeight: '18px', margin: '0 0 8px' },
  button: {
    backgroundColor: '#1f4fd8',
    borderRadius: '10px',
    color: '#ffffff',
    display: 'inline-block',
    fontSize: '14px',
    fontWeight: 600,
    padding: '10px 18px',
    textDecoration: 'none',
  },
  hr: { borderColor: '#e7e5e4', margin: '20px 0' },
  label: { color: '#6b6560', fontSize: '12px', margin: '0', textTransform: 'uppercase' },
  value: { fontSize: '14px', lineHeight: '22px', margin: '0 0 10px' },
} satisfies Record<string, CSSProperties>;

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
      <Head />
      <Preview>{preview}</Preview>
      <Body style={emailStyles.body}>
        <Container style={emailStyles.container}>
          <Text style={emailStyles.brand}>StratiqAI</Text>
          <Section>{children}</Section>
          <Hr style={emailStyles.hr} />
          <Text style={emailStyles.muted}>{footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}
