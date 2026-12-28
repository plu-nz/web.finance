import { describe, expect, it } from 'vitest';
import { nextMonth, nextView } from './chart-nav';
const months = ['2026-01', '2026-02', '2026-03'];
describe('nextMonth', () => {
  it('moves one month with the arrows', () => {
    expect(nextMonth(months, '2026-02', 'ArrowLeft')).toBe('2026-01');
    expect(nextMonth(months, '2026-02', 'ArrowRight')).toBe('2026-03');
  });
  it('jumps to the first and last month', () => {
    expect(nextMonth(months, '2026-02', 'Home')).toBe('2026-01');
    expect(nextMonth(months, '2026-02', 'End')).toBe('2026-03');
  });
  it('stops at the edges and ignores other keys', () => {
    expect(nextMonth(months, '2026-01', 'ArrowLeft')).toBeUndefined();
    expect(nextMonth(months, '2026-03', 'ArrowRight')).toBeUndefined();
    expect(nextMonth(months, '2026-03', 'End')).toBeUndefined();
    expect(nextMonth(months, '2026-02', 'Tab')).toBeUndefined();
    expect(nextMonth([], '2026-02', 'Home')).toBeUndefined();
  });
  it('mirrors the arrows in right-to-left layouts', () => {
    expect(nextMonth(months, '2026-02', 'ArrowLeft', true)).toBe('2026-03');
  });
});

describe('analysis tabs', () => {
  it('moves with the arrows, wrapping, and jumps with Home and End', () => {
    expect(nextView('monthly', 'ArrowRight')).toBe('categories');
    expect(nextView('monthly', 'ArrowLeft')).toBe('flow');
    expect(nextView('flow', 'ArrowRight')).toBe('monthly');
    expect(nextView('banks', 'Home')).toBe('monthly');
    expect(nextView('banks', 'End')).toBe('flow');
    expect(nextView('banks', 'Enter')).toBeUndefined();
  });
});
