import { describe, expect, it } from 'vitest';
import type { Transaction } from './sheets';
import { activeFilterCount, defaultFilters, distinct, emptyFilters, filterTransactions, groupByDay, monthlySeries, paginate, summarize } from './transactions';

function tx(id: string, over: Partial<Transaction> = {}): Transaction {
  return { id, date: '2026-03-10', month: '2026-03', account: 'Nubank', description: 'Mercado', type: '', group: 'Gasto', category: 'Mercado', amount: -10, ...over };
}
const rows = [
  tx('a', { date: '2026-03-10', amount: -50 }),
  tx('b', { date: '2026-03-10', group: 'Entrada', category: 'Renda', amount: 200 }),
  tx('c', { date: '2026-02-01', month: '2026-02', account: 'Itaú', group: 'Compra no cartão', description: 'Uber', category: 'Transporte', amount: -30 }),
  tx('d', { date: '2026-02-01', month: '2026-02', group: 'Investimento', amount: -100 }),
];

describe('filterTransactions', () => {
  it('matches the search term against description and account, ignoring case', () => {
    expect(filterTransactions(rows, { ...emptyFilters, query: ' UBER ' }, 'en').map((r) => r.id)).toEqual(['c']);
    expect(filterTransactions(rows, { ...emptyFilters, query: 'itaú' }, 'pt').map((r) => r.id)).toEqual(['c']);
  });
  it('combines period, category and account filters', () => {
    expect(filterTransactions(rows, { ...emptyFilters, from: '2026-03-01', to: '2026-03-31', category: 'Renda' }, 'en').map((r) => r.id)).toEqual(['b']);
    expect(filterTransactions(rows, { ...emptyFilters, accounts: ['Itaú'] }, 'en').map((r) => r.id)).toEqual(['c']);
    expect(filterTransactions(rows, { ...emptyFilters, accounts: ['Itaú', 'Nubank'] }, 'en')).toEqual(rows);
    expect(filterTransactions(rows, { ...emptyFilters, accounts: [] }, 'en')).toEqual(rows);
  });
  it('counts only the filters behind the filter sheet', () => {
    expect(activeFilterCount({ ...emptyFilters, query: 'x', category: '', accounts: ['Nubank', 'Itaú'], preset: '', from: '2026-03-01' })).toBe(2);
    expect(activeFilterCount(emptyFilters)).toBe(0);
    expect(activeFilterCount(defaultFilters(new Date(2026, 2, 15)))).toBe(0);
  });
});

describe('period filtering', () => {
  it('includes both bounds and leaves a side open when empty', () => {
    expect(filterTransactions(rows, { ...emptyFilters, from: '2026-02-01', to: '2026-02-01' }, 'en').map((r) => r.id)).toEqual(['c', 'd']);
    expect(filterTransactions(rows, { ...emptyFilters, from: '2026-03-10' }, 'en').map((r) => r.id)).toEqual(['a', 'b']);
    expect(filterTransactions(rows, { ...emptyFilters, to: '2026-02-28' }, 'en').map((r) => r.id)).toEqual(['c', 'd']);
    expect(filterTransactions([tx('n', { date: '' })], { ...emptyFilters, from: '2026-01-01' }, 'en')).toEqual([]);
  });
});

describe('summarize', () => {
  it('counts income, spending and cards, and leaves transfers and investments out', () => {
    expect(summarize(rows)).toEqual({ incoming: 200, outgoing: 80, balance: 120 });
  });
});

describe('monthlySeries', () => {
  it('returns the latest months oldest first with a shared scale', () => {
    const series = monthlySeries(rows);
    expect(series.map((m) => m.month)).toEqual(['2026-02', '2026-03']);
    expect(series[1]).toMatchObject({ income: 200, expense: 50, max: 200 });
    expect(monthlySeries(rows, 1).map((m) => m.month)).toEqual(['2026-03']);
  });
  it('stacks the net invested amount on spending and scales to the taller bar', () => {
    const series = monthlySeries([
      ...rows,
      tx('e', { date: '2026-03-12', group: 'Investimento', amount: -300 }),
      tx('f', { date: '2026-03-20', group: 'Investimento', amount: 100 }),
    ]);
    expect(series[0]).toMatchObject({ month: '2026-02', invested: 100 });
    expect(series[1]).toMatchObject({ income: 200, expense: 50, invested: 200, max: 250 });
  });
  it('shows no invested amount for a month that took more out than it put in', () => {
    const series = monthlySeries([tx('g', { group: 'Investimento', amount: 500 })]);
    expect(series[0]).toMatchObject({ invested: 0, max: 1 });
  });
  it('never uses a zero scale', () => {
    expect(monthlySeries([])).toEqual([]);
    expect(monthlySeries([tx('z', { group: 'Reserva' })])[0].max).toBe(1);
  });
});

describe('distinct', () => {
  it('returns sorted unique non-empty values', () => {
    expect(distinct([...rows, tx('e', { account: '' })], 'account')).toEqual(['Itaú', 'Nubank']);
  });
});

describe('groupByDay', () => {
  it('groups consecutive rows of the same date', () => {
    const days = groupByDay(rows);
    expect(days.map((d) => [d.date, d.rows.length])).toEqual([['2026-03-10', 2], ['2026-02-01', 2]]);
    expect(groupByDay([])).toEqual([]);
  });
});

describe('paginate', () => {
  it('shows the first rows and reports the rest', () => {
    expect(paginate([1, 2, 3, 4, 5], 2)).toEqual({ shown: [1, 2], remaining: 3 });
    expect(paginate([1, 2], 50)).toEqual({ shown: [1, 2], remaining: 0 });
    expect(paginate([1, 2], -1)).toEqual({ shown: [], remaining: 2 });
  });
});
