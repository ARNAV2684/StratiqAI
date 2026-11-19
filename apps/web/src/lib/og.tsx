import { ImageResponse } from 'next/og';
import { site } from './site';

/**
 * The social share image (1200 × 630), drawn in code so no image file or logo is needed.
 * Colours are the values of the shared design tokens; next/og cannot read CSS variables.
 */
export const ogSize = { width: 1200, height: 630 };
export const ogContentType = 'image/png';

const colors = { bg: '#fafaf9', text: '#1c1917', muted: '#6b6560', accent: '#1f4fd8', border: '#e7e5e4' };

export function ogImage({ eyebrow, headline }: { eyebrow?: string; headline: string }) {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: colors.bg,
        color: colors.text,
        padding: 72,
        borderTop: `14px solid ${colors.accent}`,
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>{site.name}</div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {eyebrow ? (
          <div style={{ display: 'flex', fontSize: 28, color: colors.accent, marginBottom: 20 }}>
            {eyebrow}
          </div>
        ) : null}
        <div
          style={{
            display: 'flex',
            fontSize: headline.length > 70 ? 52 : 66,
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: -2,
          }}
        >
          {headline}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: 28,
          color: colors.muted,
          borderTop: `2px solid ${colors.border}`,
          paddingTop: 28,
        }}
      >
        QuickBooks + Stripe · read-only
      </div>
    </div>,
    ogSize,
  );
}
