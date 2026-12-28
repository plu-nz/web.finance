import { describe, expect, it } from 'vitest';
import { budgetReport } from './budgets';
import { buildClassifier } from './classify';
import { categoryOptions, groupForCategory } from './edits';
import { categoryBreakdown, flowTotals, spendingByBank } from './insights';
import type { Transaction } from './sheets';
import { monthlySeries, summarize } from './transactions';

describe('category dropdowns', () => {
  it('lists categories in order, keeps an unlisted one, and maps a category to its group', () => {
    const { catalog } = buildClassifier({ categorias: [['categoria', 'grupo', 'conta_no_resumo', 'ordem'], ['Salário', 'Entrada', 'sim', 2], ['Lazer', 'Gasto', 'sim', 1]] });
    expect(catalog.categories).toEqual(['Lazer', 'Salário']);
    expect(categoryOptions(catalog.categories, 'Antiga')).toEqual([...catalog.categories, 'Antiga']);
    expect(categoryOptions(catalog.categories, 'Lazer')).toEqual(catalog.categories);
    expect(groupForCategory(catalog, 'Salário', false)).toBe('Entrada');
    expect(groupForCategory(catalog, 'Desconhecida', false)).toBe('');
    const split = buildClassifier({ categorias: [['categoria', 'grupo'], ['Outros', 'Gasto / Entrada']] }).catalog;
    expect([groupForCategory(split, 'Outros', false), groupForCategory(split, 'Outros', true)]).toEqual(['Gasto', 'Entrada']);
  });
});

describe('signed spending', () => {
  it('agrees with the expense total in every aggregation when a refund is involved', () => {
    const rows: Transaction[] = [
      { id: 'a', date: '2026-03-01', month: '2026-03', account: 'A', description: 'a', type: '', group: 'Gasto', category: 'Lazer', amount: -100 },
      { id: 'b', date: '2026-03-02', month: '2026-03', account: 'B', description: 'b', type: '', group: 'Gasto', category: 'Casa', amount: -20 },
      { id: 'r', date: '2026-03-03', month: '2026-03', account: 'C', description: 'r', type: '', group: 'Gasto', category: 'Compras', amount: 150, refund: true },
    ];
    const total = summarize(rows).outgoing;
    expect(total).toBe(-30);
    expect(flowTotals(rows).outgoing).toBe(total);
    expect(monthlySeries(rows)[0]).toMatchObject({ expense: -30, max: 1 });
    const categories = categoryBreakdown(rows, null);
    expect(categories.reduce((sum, item) => sum + item.amount, 0)).toBe(total);
    expect(categories.map((item) => item.share)).toEqual([100 / 120, 20 / 120, 0]);
    const banks = spendingByBank(rows);
    expect(banks.reduce((sum, item) => sum + item.amount, 0)).toBe(total);
    expect(banks.every((item) => item.share >= 0 && item.share <= 1)).toBe(true);
    const budgets = budgetReport(rows, new Map([['compras', { category: 'Compras', limit: 100 }]]), new Date(2026, 2, 20));
    expect(budgets.lines[0].spent).toBe(-150);
    expect(budgets.lines[0].spent + budgets.unbudgeted).toBe(total);
  });
});
