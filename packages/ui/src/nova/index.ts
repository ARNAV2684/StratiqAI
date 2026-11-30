/**
 * Nova's look (S2.2.2): the base of the app's frontend since 21 Nov 2026 (ADR-0035; Arnav: "Use the
 * dashboard which we have made as the base as of now"). Ported from his Nova frontend
 * (`reference/nova/`). Styles: `@stratiq/ui/nova.css`; Tailwind theme: `src/nova/styles/theme.css`.
 *
 * Components receive finished values from a saved run; they never calculate a metric (rule 6).
 */
export * from './format';
export * from './ui';
export * from './mode-cookie';
export * from './mode';
export * from './charts';
export * from './companion';
export * from './pieces';
export * from './statement';
export * from './figures';
