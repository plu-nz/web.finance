import { cellText, table } from './cells';
import { isSpending, spendingOf, type SummaryMap } from './transactions';
import type { Transaction } from './sheets';

/** Monthly limits by lowercase category name; the category keeps the spelling of its newest row. */
export type Budgets = Map<string, { category: string; limit: number }>;
export type BudgetStatus = 'ok' | 'near' | 'over';
/** Share of the limit where a budget counts as near. */
export const nearShare = 0.8;

/** A limit cell: a number, or text with a decimal comma or point. Blank, zero, negative or invalid means "no limit". */
export function parseLimit(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : 0;
  let text = cellText(value).replace(/\s/g, '');
  if (!text) return 0;
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  const number = Number(text);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

/** Reads `orcamentos`. Rows are only appended, so the last row of a category wins; a blank or zero limit removes it. */
export function parseBudgets(rows: unknown[][]): Budgets {
  const budgets: Budgets = new Map();
  for (const row of table(rows, true)) {
    const category = cellText(row.categoria);
    if (!category) continue;
    const limit = parseLimit(row.limite);
    if (limit > 0) budgets.set(category.toLowerCase(), { category, limit });
    else budgets.delete(category.toLowerCase());
  }
  return budgets;
}

export interface BudgetLine {
  category: string;
  limit: number;
  spent: number;
  /** Month-end spending if the pace so far continues. */
  projected: number;
  /** Spent over limit, 1 = exactly at the limit. */
  share: number;
  status: BudgetStatus;
}
export interface BudgetReport { month: string; day: number; days: number; lines: BudgetLine[]; total: BudgetLine | null; unbudgeted: number }

export function budgetStatus(spent: number, limit: number): BudgetStatus {
  if (spent > limit) return 'over';
  return limit > 0 && spent / limit >= nearShare ? 'near' : 'ok';
}

/** Linear month-end projection: the spending so far spread over the elapsed days. */
export function projectMonth(spent: number, day: number, days: number): number {
  return day > 0 ? spent / day * days : spent;
}

function line(category: string, limit: number, spent: number, day: number, days: number): BudgetLine {
  return { category, limit, spent, projected: projectMonth(spent, day, days), share: limit > 0 ? spent / limit : 0, status: budgetStatus(spent, limit) };
}

/** Spending against each budget for the calendar month of `today`, largest share of the limit first. */
export function budgetReport(rows: Transaction[], budgets: Budgets, today: Date, summary?: SummaryMap): BudgetReport {
  const year = today.getFullYear(), monthIndex = today.getMonth();
  const month = `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}`;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const day = today.getDate();
  const spent = new Map<string, number>();
  for (const row of rows) {
    if (row.month !== month || !isSpending(row, summary)) continue;
    const key = row.category.trim().toLowerCase();
    spent.set(key, (spent.get(key) ?? 0) + spendingOf(row, summary));
  }
  const lines = [...budgets.entries()].map(([key, budget]) => line(budget.category, budget.limit, spent.get(key) ?? 0, day, days))
    .sort((a, b) => b.share - a.share || a.category.localeCompare(b.category));
  const budgeted = new Set(budgets.keys());
  const unbudgeted = [...spent.entries()].filter(([key]) => !budgeted.has(key)).reduce((sum, [, value]) => sum + value, 0);
  const total = lines.length
    ? line('', lines.reduce((sum, item) => sum + item.limit, 0), lines.reduce((sum, item) => sum + item.spent, 0), day, days)
    : null;
  return { month, day, days, lines, total, unbudgeted };
}
