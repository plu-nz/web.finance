import { describe, expect, it } from 'vitest';
import { budgetReport, budgetStatus, parseBudgets, parseLimit, projectMonth } from './budgets';
import type { Transaction } from './sheets';

const tx = (month: string, category: string, amount: number, group = 'Gasto'): Transaction => ({
  id: `${month}-${category}-${amount}`, date: `${month}-05`, month, account: 'A', description: 'x', type: '', group, category, amount,
});
const head = ['categoria', 'limite', 'criado_em'];

describe('parseBudgets', () => {
  it('lets the last row of a category win, ignoring case', () => {
    const budgets = parseBudgets([head, ['Mercado', 500, 'a'], ['mercado', 650, 'b'], ['Lazer', '200,50', 'c']]);
    expect(budgets.get('mercado')).toEqual({ category: 'mercado', limit: 650 });
    expect(budgets.get('lazer')?.limit).toBe(200.5);
  });
  it('removes a category when the last row has a blank or zero limit', () => {
    const budgets = parseBudgets([head, ['Mercado', 500, 'a'], ['Mercado', '', 'b'], ['Lazer', 100, 'c'], ['Lazer', 0, 'd'], ['Casa', 10, 'e']]);
    expect([...budgets.keys()]).toEqual(['casa']);
  });
  it('can be set again after a removal and ignores rows without a category', () => {
    const budgets = parseBudgets([head, ['Mercado', 500, 'a'], ['Mercado', '', 'b'], ['Mercado', 300, 'c'], ['', 50, 'd']]);
    expect([...budgets.values()]).toEqual([{ category: 'Mercado', limit: 300 }]);
  });
  it('is empty for an empty tab', () => { expect(parseBudgets([]).size).toBe(0); });
});

describe('parseLimit', () => {
  it('reads numbers and decimal comma or point text', () => {
    expect(parseLimit(12.5)).toBe(12.5);
    expect(parseLimit('1.500,25')).toBe(1500.25);
    expect(parseLimit('80.5')).toBe(80.5);
    expect(parseLimit('abc')).toBe(0);
    expect(parseLimit(-3)).toBe(0);
    expect(parseLimit('')).toBe(0);
  });
});

describe('progress math', () => {
  it('classifies on track, near and over', () => {
    expect(budgetStatus(79, 100)).toBe('ok');
    expect(budgetStatus(80, 100)).toBe('near');
    expect(budgetStatus(100, 100)).toBe('near');
    expect(budgetStatus(100.01, 100)).toBe('over');
  });
  it('projects linearly by day', () => {
    expect(projectMonth(100, 10, 30)).toBe(300);
    expect(projectMonth(50, 0, 30)).toBe(50);
  });
});

describe('budgetReport', () => {
  const today = new Date(2026, 11, 10); // 10 Dec 2026, 31 days
  const budgets = parseBudgets([head, ['Mercado', 400, ''], ['Lazer', 100, '']]);
  const rows = [
    tx('2026-12', 'Mercado', -300), tx('2026-12', 'mercado', -20, 'Compra no cartão'), tx('2026-12', 'Lazer', -10),
    tx('2026-12', 'Outros', -40), tx('2026-12', 'Salário', 5000, 'Entrada'), tx('2026-11', 'Mercado', -999),
  ];
  it('sums the current month only, by category and by spending group', () => {
    const report = budgetReport(rows, budgets, today);
    expect(report.month).toBe('2026-12');
    expect([report.day, report.days]).toEqual([10, 31]);
    expect(report.lines.map((line) => [line.category, line.spent, line.status])).toEqual([['Mercado', 320, 'near'], ['Lazer', 10, 'ok']]);
    expect(report.lines[0].projected).toBeCloseTo(320 / 10 * 31);
    expect(report.unbudgeted).toBe(40);
  });
  it('totals limits and spending of the budgeted categories', () => {
    const { total } = budgetReport(rows, budgets, today);
    expect(total).toMatchObject({ limit: 500, spent: 330, status: 'ok' });
    expect(total?.projected).toBeCloseTo(330 / 10 * 31);
  });
  it('has no total without budgets', () => {
    expect(budgetReport(rows, new Map(), today).total).toBeNull();
  });
});
