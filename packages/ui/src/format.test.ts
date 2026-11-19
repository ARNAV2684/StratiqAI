import { describe, it, expect } from 'vitest';
import {
  formatMoney,
  formatPercent,
  formatMonth,
  formatDate,
  formatMonthsCount,
  formatCount,
} from './format';

describe('formatMoney', () => {
  it('formats whole dollars with separators', () => {
    expect(formatMoney(412600)).toBe('$412,600');
    expect(formatMoney(0)).toBe('$0');
  });
  it('uses a real minus sign for negatives', () => {
    expect(formatMoney(-36200)).toBe('−$36,200');
  });
  it('shows cents and signs on request', () => {
    expect(formatMoney(32840.4, { cents: true })).toBe('$32,840.40');
    expect(formatMoney(900, { sign: true })).toBe('+$900');
  });
  it('has a compact form for charts', () => {
    expect(formatMoney(412600, { compact: true })).toBe('$413K');
    expect(formatMoney(17200, { compact: true })).toBe('$17.2K');
    expect(formatMoney(1200000, { compact: true })).toBe('$1.2M');
    expect(formatMoney(-50000, { compact: true })).toBe('−$50K');
    expect(formatMoney(950, { compact: true })).toBe('$950');
  });
  it('shows a dash for a missing value, never $0', () => {
    expect(formatMoney(Number.NaN)).toBe('—');
  });
});

describe('formatPercent', () => {
  it('takes a ratio', () => {
    expect(formatPercent(0.055)).toBe('5.5%');
    expect(formatPercent(0.055, { sign: true })).toBe('+5.5%');
    expect(formatPercent(-0.2, { decimals: 0 })).toBe('−20%');
  });
});

describe('dates and counts', () => {
  it('formats months', () => {
    expect(formatMonth('2026-10')).toBe('Oct 2026');
    expect(formatMonth('2027-11', { long: true })).toBe('November 2027');
    expect(formatMonth('not a month')).toBe('not a month');
  });
  it('formats dates', () => {
    expect(formatDate('2026-10-31')).toBe('31 Oct 2026');
  });
  it('formats runway lengths and counts', () => {
    expect(formatMonthsCount(12)).toBe('12.0 months');
    expect(formatMonthsCount(1)).toBe('1.0 month');
    expect(formatCount(1240)).toBe('1,240');
  });
});
