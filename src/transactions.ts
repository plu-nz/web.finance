import type { Transaction } from './sheets';

export type GroupKey = 'groupExpense' | 'groupCard' | 'groupIncome' | 'groupTransfer' | 'groupInvestment' | 'groupReserve';
/** Transaction groups written to the `grupo` column, with the locale key of their label. */
export const groups: Array<{ value: string; label: GroupKey }> = [
  { value: 'Gasto', label: 'groupExpense' }, { value: 'Compra no cartão', label: 'groupCard' },
  { value: 'Entrada', label: 'groupIncome' }, { value: 'Entre contas', label: 'groupTransfer' },
  { value: 'Investimento', label: 'groupInvestment' }, { value: 'Reserva', label: 'groupReserve' },
];

export interface Draft { category: string; group: string }
export interface Filters { query: string; month: string; category: string; account: string }
export const emptyFilters: Filters = { query: '', month: '', category: '', account: '' };

/** Number of transactions shown first and added by each "load more". */
export const pageSize = 50;

const isIncome = (row: Transaction) => row.group === 'Entrada';
const isSpending = (row: Transaction) => row.group === 'Gasto' || row.group === 'Compra no cartão';

export function filterTransactions(rows: Transaction[], filters: Filters, locale: string): Transaction[] {
  const term = filters.query.trim().toLocaleLowerCase(locale);
  return rows.filter((row) => (!filters.month || row.month === filters.month)
    && (!filters.category || row.category === filters.category)
    && (!filters.account || row.account === filters.account)
    && (!term || `${row.description} ${row.account}`.toLocaleLowerCase(locale).includes(term)));
}

/** Number of filters that narrow the list, excluding the free-text search. */
export function activeFilterCount(filters: Filters): number {
  return [filters.month, filters.category, filters.account].filter(Boolean).length;
}

export function summarize(rows: Transaction[]): { incoming: number; outgoing: number; balance: number } {
  const incoming = rows.filter(isIncome).reduce((sum, row) => sum + Math.abs(row.amount), 0);
  const outgoing = rows.filter(isSpending).reduce((sum, row) => sum + Math.abs(row.amount), 0);
  return { incoming, outgoing, balance: incoming - outgoing };
}

export interface MonthTotals { month: string; income: number; expense: number; max: number }
/** Income and spending for the latest `limit` months, oldest first. `max` is the shared bar scale. */
export function monthlySeries(rows: Transaction[], limit = 8): MonthTotals[] {
  const data = new Map<string, { income: number; expense: number }>();
  for (const row of rows) {
    if (!row.month) continue;
    const item = data.get(row.month) || { income: 0, expense: 0 };
    if (isIncome(row)) item.income += Math.abs(row.amount);
    else if (isSpending(row)) item.expense += Math.abs(row.amount);
    data.set(row.month, item);
  }
  const entries = [...data.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-limit);
  const maximum = Math.max(1, ...entries.flatMap(([, item]) => [item.income, item.expense]));
  return entries.map(([month, item]) => ({ month, ...item, max: maximum }));
}

export function distinct(rows: Transaction[], key: 'account' | 'category' | 'month'): string[] {
  return [...new Set(rows.map((row) => row[key]).filter(Boolean))].sort();
}

/** Splits an already sorted list into consecutive runs that share a date. */
export function groupByDay(rows: Transaction[]): Array<{ date: string; rows: Transaction[] }> {
  const days: Array<{ date: string; rows: Transaction[] }> = [];
  for (const row of rows) {
    const last = days[days.length - 1];
    if (last && last.date === row.date) last.rows.push(row);
    else days.push({ date: row.date, rows: [row] });
  }
  return days;
}

/** The first `visible` rows, rounded to whole pages, plus how many remain hidden. */
export function paginate<T>(rows: T[], visible: number): { shown: T[]; remaining: number } {
  const shown = rows.slice(0, Math.max(0, visible));
  return { shown, remaining: rows.length - shown.length };
}
