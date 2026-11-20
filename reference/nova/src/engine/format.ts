export const money = (n: number, opts: { compact?: boolean; sign?: boolean } = {}) => {
  const sign = opts.sign && n > 0 ? '+' : n < 0 ? '−' : '';
  const a = Math.abs(n);
  if (opts.compact) {
    if (a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2)}M`;
    if (a >= 1_000) return `${sign}$${(a / 1_000).toFixed(a >= 100_000 ? 0 : 1)}K`;
    return `${sign}$${Math.round(a)}`;
  }
  return `${sign}$${Math.round(a).toLocaleString('en-US')}`;
};

export const pct = (n: number, digits = 1, sign = false) =>
  `${sign && n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n * 100).toFixed(digits)}%`;

export const months = (n: number) => {
  if (!isFinite(n) || n >= 36) return '36+ months';
  const r = Math.round(n * 10) / 10;
  return `${r} ${r === 1 ? 'month' : 'months'}`;
};

export const monthsShort = (n: number) => (!isFinite(n) || n >= 36 ? '36+' : (Math.round(n * 10) / 10).toFixed(1));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Month index 0 = Nov 2026 (first projected month). */
export const projMonthLabel = (i: number, long = false) => {
  const abs = 10 + i; // Nov 2026 = month 10 of 2026
  const y = 2026 + Math.floor(abs / 12);
  const mo = abs % 12;
  return long ? `${MONTHS_LONG[mo]} ${y}` : `${MONTHS[mo]} '${String(y).slice(2)}`;
};

export const dateLong = (d: Date) =>
  d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
