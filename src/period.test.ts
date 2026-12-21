import { describe, expect, it } from 'vitest';
import { inRange, isoDay, presetRange } from './period';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe('presetRange', () => {
  it('counts today as the last day of a rolling range', () => {
    expect(presetRange('7d', day(2026, 12, 21))).toEqual({ from: '2026-12-15', to: '2026-12-21' });
    expect(presetRange('30d', day(2026, 12, 21))).toEqual({ from: '2026-11-22', to: '2026-12-21' });
    expect(presetRange('90d', day(2026, 12, 21))).toEqual({ from: '2026-09-23', to: '2026-12-21' });
  });
  it('crosses month and year boundaries', () => {
    expect(presetRange('7d', day(2026, 1, 3))).toEqual({ from: '2025-12-28', to: '2026-01-03' });
    expect(presetRange('30d', day(2026, 3, 1))).toEqual({ from: '2026-01-31', to: '2026-03-01' });
  });
  it('handles leap years', () => {
    expect(presetRange('30d', day(2024, 3, 1))).toEqual({ from: '2024-02-01', to: '2024-03-01' });
    expect(presetRange('lastMonth', day(2024, 3, 15))).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(presetRange('lastMonth', day(2026, 3, 15))).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
  it('runs this month and this year from their first day to today', () => {
    expect(presetRange('month', day(2026, 12, 21))).toEqual({ from: '2026-12-01', to: '2026-12-21' });
    expect(presetRange('year', day(2026, 12, 21))).toEqual({ from: '2026-01-01', to: '2026-12-21' });
  });
  it('uses the whole previous month, including from January', () => {
    expect(presetRange('lastMonth', day(2026, 1, 10))).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(presetRange('lastMonth', day(2026, 5, 31))).toEqual({ from: '2026-04-01', to: '2026-04-30' });
  });
  it('has no bounds for all', () => {
    expect(presetRange('all', day(2026, 1, 1))).toEqual({ from: '', to: '' });
  });
});

describe('inRange / isoDay', () => {
  it('is inclusive on both ends', () => {
    expect(inRange('2026-01-01', '2026-01-01', '2026-01-31')).toBe(true);
    expect(inRange('2026-01-31', '2026-01-01', '2026-01-31')).toBe(true);
    expect(inRange('2025-12-31', '2026-01-01', '2026-01-31')).toBe(false);
    expect(inRange('2026-02-01', '2026-01-01', '2026-01-31')).toBe(false);
    expect(inRange('', '', '')).toBe(true);
  });
  it('formats local days with padding', () => { expect(isoDay(day(2026, 3, 5))).toBe('2026-03-05'); });
});
