import { defaultPreset, inRange, presetRange, type Preset } from './period';
import type { Draft } from './edits';
import type { Nature } from './nature';
import type { Transaction } from './sheets';

export type GroupKey = 'groupExpense' | 'groupCard' | 'groupIncome' | 'groupTransfer' | 'groupInvestment' | 'groupReserve';
/** Transaction groups written to the `grupo` column, with the locale key of their label. */
export const groups: Array<{ value: string; label: GroupKey }> = [
  { value: 'Gasto', label: 'groupExpense' }, { value: 'Compra no cartão', label: 'groupCard' },
  { value: 'Entrada', label: 'groupIncome' }, { value: 'Entre contas', label: 'groupTransfer' },
  { value: 'Investimento', label: 'groupInvestment' }, { value: 'Reserva', label: 'groupReserve' },
];

export type { Draft };
/** `accounts` is the selected banks; empty means all banks. `preset` is '' while the From/To dates are a custom range. An empty `from` or `to` leaves that side open. */
export interface Filters { query: string; category: string; accounts: string[]; preset: Preset | ''; from: string; to: string; nature: Nature | '' }
/** No restriction at all; the app starts from `defaultFilters` instead. */
export const emptyFilters: Filters = { query: '', category: '', accounts: [], preset: 'all', from: '', to: '', nature: '' };
export function defaultFilters(today: Date): Filters { return { ...emptyFilters, preset: defaultPreset, ...presetRange(defaultPreset, today) }; }
const customRange = (filters: Filters) => filters.preset === '' && (filters.from !== '' || filters.to !== '');

/** Number of transactions shown first and added by each "load more". */
export const pageSize = 50;

/** Lowercase category name to `conta_no_resumo` from the workbook; categories it does not list count by their group. */
export type SummaryMap = ReadonlyMap<string, boolean>;
const listed = (row: Transaction, summary?: SummaryMap) => summary?.get(row.category.trim().toLowerCase()) ?? true;
export const isIncome = (row: Transaction, summary?: SummaryMap) => row.group === 'Entrada' && listed(row, summary);
export const isSpending = (row: Transaction, summary?: SummaryMap) => (row.group === 'Gasto' || row.group === 'Compra no cartão') && listed(row, summary);

/** What a row adds to spending: negative for a card refund, zero for anything that is not spending. */
export function spendingOf(row: Transaction, summary?: SummaryMap): number {
  if (!isSpending(row, summary)) return 0;
  return row.refund ? -Math.abs(row.amount) : Math.abs(row.amount);
}
/** Income is derived; only spending is fixed, variable or undefined; other rows have no nature. */
export function natureOf(row: Transaction, summary?: SummaryMap): Nature | null {
  if (isIncome(row, summary)) return 'income';
  return isSpending(row, summary) ? row.nature ?? 'undefined' : null;
}
export function filterTransactions(rows: Transaction[], filters: Filters, locale: string, summary?: SummaryMap): Transaction[] {
  const term = filters.query.trim().toLocaleLowerCase(locale);
  return rows.filter((row) => inRange(row.date, filters.from, filters.to)
    && (!filters.category || row.category === filters.category)
    && (!filters.nature || natureOf(row, summary) === filters.nature)
    && (filters.accounts.length === 0 || filters.accounts.includes(row.account))
    && (!term || `${row.description} ${row.account}`.toLocaleLowerCase(locale).includes(term)));
}

/** Filters behind the filter sheet that narrow the list: category, bank and a custom range (presets show in the pill row). */
export function activeFilterCount(filters: Filters): number {
  return (filters.category ? 1 : 0) + (filters.nature ? 1 : 0) + (filters.accounts.length ? 1 : 0) + (customRange(filters) ? 1 : 0);
}

export function summarize(rows: Transaction[], summary?: SummaryMap): { incoming: number; outgoing: number; balance: number } {
  const incoming = rows.filter((row) => isIncome(row, summary)).reduce((sum, row) => sum + Math.abs(row.amount), 0);
  const outgoing = rows.reduce((sum, row) => sum + spendingOf(row, summary), 0);
  return { incoming, outgoing, balance: incoming - outgoing };
}

export interface MonthTotals { month: string; income: number; expense: number; invested: number; max: number }
/**
 * Income, spending and net invested for the latest `limit` months, oldest first. Invested is the money put into the
 * Investimento group minus what came back from it (never below zero), and it stacks on top of spending. `max` is the
 * shared bar scale: the taller of income and spending plus invested.
 */
export function monthlySeries(rows: Transaction[], limit = 8, summary?: SummaryMap): MonthTotals[] {
  const data = new Map<string, { income: number; expense: number; invested: number }>();
  for (const row of rows) {
    if (!row.month) continue;
    const item = data.get(row.month) || { income: 0, expense: 0, invested: 0 };
    if (isIncome(row, summary)) item.income += Math.abs(row.amount);
    else if (isSpending(row, summary)) item.expense += spendingOf(row, summary);
    else if (row.group === 'Investimento') item.invested -= row.amount;
    data.set(row.month, item);
  }
  const entries = [...data.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-limit)
    .map(([month, item]) => ({ month, ...item, invested: Math.max(0, item.invested) }));
  const maximum = Math.max(1, ...entries.flatMap((item) => [item.income, Math.max(0, item.expense) + item.invested]));
  return entries.map((item) => ({ ...item, max: maximum }));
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

/** Group options for a select: the workbook's groups (or the built-in list) plus the current value when it is unknown. */
export function groupChoices(workbookGroups: string[], current: string): Array<{ value: string; label: GroupKey | null }> {
  const known = new Map(groups.map((group) => [group.value, group.label]));
  const values = workbookGroups.length ? workbookGroups : groups.map((group) => group.value);
  if (current && !values.includes(current)) values.push(current);
  return values.map((value) => ({ value, label: known.get(value) ?? null }));
}

/** Bank name to its color, for the rows that have one. */
export function bankColors(rows: Transaction[]): Map<string, string> {
  const colors = new Map<string, string>();
  for (const row of rows) if (row.color && row.account && !colors.has(row.account)) colors.set(row.account, row.color);
  return colors;
}
