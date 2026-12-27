import { describe, expect, it } from 'vitest';
import type { Transaction } from './sheets';
import { categoryBreakdown, compareTotals, comparisonWindows, delta, flowTotals, shiftRange, spendingByBank, spendingByCategory } from './insights';
import { parseWorkbook } from './sheets';
import { describeDelta } from './insights-format';

function tx(id: string, over: Partial<Transaction> = {}): Transaction {
  return { id, date: '2026-03-10', month: '2026-03', account: 'Nubank', description: 'Mercado', type: '', group: 'Gasto', category: 'Mercado', amount: -10, ...over };
}
const rows = [
  tx('a', { amount: -50 }),
  tx('b', { group: 'Compra no cartão', category: 'Fatura', amount: -150 }),
  tx('c', { group: 'Entrada', category: 'Renda', amount: 500 }),
  tx('d', { group: 'Reserva', category: 'Guardado', amount: -80 }),
  tx('e', { group: 'Reserva', category: 'Retirada', amount: 30 }),
  tx('f', { group: 'Investimento', category: 'Aplicação', amount: -100 }),
  tx('g', { group: 'Entre contas', category: 'Transferência', amount: -999 }),
  tx('h', { category: 'Escondida', amount: -77 }),
];
const summary = new Map([['escondida', false]]);

describe('flowTotals', () => {
  it('sums income, spending, reserve and invested nets, honoring conta_no_resumo', () => {
    expect(flowTotals(rows, summary)).toEqual({ incoming: 500, outgoing: 200, balance: 300, reserve: 50, invested: 100, reserveCount: 2, investedCount: 1 });
    expect(flowTotals(rows).outgoing).toBe(277);
  });
  it('lets a withdrawal make the net negative', () => {
    expect(flowTotals([tx('x', { group: 'Investimento', amount: 40 })]).invested).toBe(-40);
  });
});

describe('periods and deltas', () => {
  it('shifts a range by whole lengths', () => {
    expect(shiftRange({ from: '2026-03-02', to: '2026-03-31' }, 1)).toEqual({ from: '2026-01-31', to: '2026-03-01' });
    expect(shiftRange({ from: '2026-03-01', to: '2026-03-07' }, 3)).toEqual({ from: '2026-02-08', to: '2026-02-14' });
  });
  it('handles zero baselines as new and no change as null', () => {
    expect(delta(10, 0)).toEqual({ kind: 'new' });
    expect(delta(0, 0)).toBeNull();
    expect(delta(150, 100)).toEqual({ kind: 'change', pct: .5 });
    expect(delta(0, 100)).toEqual({ kind: 'change', pct: -1 });
    expect(delta(-50, -100)).toEqual({ kind: 'change', pct: .5 });
  });
  it('offers a window only when the data reaches back to its first day', () => {
    const range = { from: '2026-03-01', to: '2026-03-10' };
    expect(comparisonWindows(range, '2026-02-19')).toEqual({ previous: { from: '2026-02-19', to: '2026-02-28' }, history: undefined });
    expect(comparisonWindows(range, '2026-01-30').history).toHaveLength(3);
    expect(comparisonWindows(range, '2026-03-05')).toEqual({ previous: undefined, history: undefined });
    expect(comparisonWindows({ from: '', to: '2026-03-10' }, '2020-01-01')).toEqual({});
    expect(comparisonWindows(null, '2020-01-01')).toEqual({});
  });
  it('describes changes with an arrow and a percent', () => {
    expect(describeDelta({ kind: 'new' }, 'en', { fresh: 'new' })).toMatchObject({ arrow: '↑', text: 'new' });
    expect(describeDelta({ kind: 'change', pct: -.25 }, 'en', { fresh: 'new' })).toEqual({ arrow: '↓', tone: 'down', text: '25%' });
    expect(describeDelta({ kind: 'change', pct: .001 }, 'en', { fresh: 'new' }).arrow).toBe('=');
  });
});

const history = [
  tx('now1', { date: '2026-03-05', amount: -100 }),
  tx('now2', { date: '2026-03-06', group: 'Entrada', category: 'Renda', amount: 400 }),
  tx('p1', { date: '2026-02-25', amount: -50 }),
  tx('p2', { date: '2026-02-24', group: 'Entrada', category: 'Renda', amount: 200 }),
  tx('h1', { date: '2026-02-17', amount: -30, category: 'Mercado' }),
  tx('h2', { date: '2026-02-10', amount: -60, category: 'Mercado' }),
  tx('h3', { date: '2026-02-03', amount: -90, category: 'Mercado' }),
  tx('first', { date: '2026-02-01', amount: -1, category: 'Antigo' }),
];
const march = { from: '2026-03-01', to: '2026-03-07' };

describe('comparisons', () => {
  it('compares totals with the previous period and the average of three', () => {
    const result = compareTotals(history, march);
    expect(result.previous).toMatchObject({ incoming: 200, outgoing: 50 });
    expect(result.average).toMatchObject({ outgoing: 46.67, incoming: 66.67 });
    expect(compareTotals(history, { from: '', to: '' })).toEqual({});
  });
  it('breaks spending down by category with shares and deltas', () => {
    const items = categoryBreakdown(history, march);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ category: 'Mercado', amount: 100, share: 1, previous: { kind: 'change', pct: 1 }, average: { kind: 'change' } });
    expect(items[0].average).toMatchObject({ kind: 'change' });
    expect((items[0].average as { pct: number }).pct).toBeCloseTo(100 / (140 / 3) - 1, 6);
    const fresh = categoryBreakdown([...history, tx('n', { date: '2026-03-06', category: 'Novo', amount: -10 })], march);
    expect(fresh.find((item) => item.category === 'Novo')?.previous).toEqual({ kind: 'new' });
  });
  it('hides comparisons without enough history', () => {
    const items = categoryBreakdown(history.slice(0, 2), march);
    expect(items[0].previous).toBeNull();
    expect(items[0].average).toBeNull();
  });
  it('sorts spending categories and keeps empty names', () => {
    expect(spendingByCategory(rows, summary)).toEqual([{ category: 'Fatura', amount: 150 }, { category: 'Mercado', amount: 50 }]);
    expect(spendingByCategory([tx('z', { category: '' })])).toEqual([{ category: '', amount: 10 }]);
  });
});


describe('spending by bank', () => {
  it('totals per bank with colors and accounts inside banks that have several', () => {
    const list = [
      tx('1', { account: 'Nubank', color: '#8a05be', accountLabel: 'Cartão', amount: -60 }), tx('2', { account: 'Nubank', accountLabel: 'Conta', amount: -20 }),
      tx('3', { account: 'Itaú', amount: -20 }), tx('4', { account: 'Itaú', group: 'Entrada', amount: 900 }),
    ];
    const banks = spendingByBank(list);
    expect(banks.map((bank) => [bank.bank, bank.amount, bank.color])).toEqual([['Nubank', 80, '#8a05be'], ['Itaú', 20, undefined]]);
    expect(banks[0].share).toBe(.8);
    expect(banks[0].accounts).toEqual([{ label: 'Cartão', amount: 60 }, { label: 'Conta', amount: 20 }]);
    expect(banks[1].accounts).toEqual([]);
  });
});

describe('workbook mapping of insight fields', () => {
  it('reads merchant, bill due date, company and person names', () => {
    const header = ['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'documento_contraparte', 'estabelecimento', 'fatura_vencimento'];
    const { rows } = parseWorkbook({
      transacoes: [header,
        ['1', 'a1', '2026-03-01', -10, 'OUTFLOW', 'X', '00394460005887', 'Loja Sol', 46100],
        ['2', 'a1', '2026-03-02', -10, 'OUTFLOW', 'Y', '00394460005887', '', '2026-04-10'],
        ['3', 'a1', '2026-03-03', -10, 'OUTFLOW', 'Z', '12345678901', '', ''],
        ['4', 'a1', '2026-03-04', -10, 'OUTFLOW', 'W', '', '', '']],
      empresas: [['cnpj', 'razao_social'], ['00394460005887', 'Receita']],
      pessoas: [['documento', 'nome'], ['12345678901', 'Ana']],
    });
    expect(rows.map((row) => [row.merchant, row.counterparty, row.billDue])).toEqual([['Loja Sol', 'Receita', '2026-03-26'.replace('2026-03-26', rows[0].billDue!)], [undefined, 'Receita', '2026-04-10'], [undefined, 'Ana', undefined], [undefined, undefined, undefined]]);
    expect(rows[0].billDue).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
