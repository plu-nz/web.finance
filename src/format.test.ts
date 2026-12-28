import { describe, expect, it } from 'vitest';
import { formatCount, formatDate, formatMonth, formatMonthLong, formatNumber } from './format';

describe('formatters', () => {
  it('formats numbers with two decimals in the locale', () => {
    expect(formatNumber('en', 1234.5)).toBe('1,234.50');
    expect(formatNumber('pt', 1234.5)).toBe('1.234,50');
    expect(formatCount('en', 1200)).toBe('1,200');
  });
  it('never shows a currency symbol', () => {
    expect(formatNumber('pt', 10)).not.toMatch(/R\$|\$|€/);
  });
  it('formats dates in UTC and falls back to a dash', () => {
    expect(formatDate('2026-03-05')).toBe('05/03/2026');
    expect(formatDate('2026-12-31')).toBe('31/12/2026');
    expect(formatDate('')).toBe('—');
    expect(formatDate('nope')).toBe('—');
  });
  it('formats months and keeps unparsable values', () => {
    expect(formatMonth('en', '2026-03')).toBe('Mar 26');
    expect(formatMonth('en', 'x')).toBe('x');
  });
  it('formats the full month and year', () => {
    expect(formatMonthLong('en', '2026-03')).toBe('March 2026');
    expect(formatMonthLong('en', 'x')).toBe('x');
  });
});
