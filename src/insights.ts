import { inRange, type Range } from './period';
import { isIncome, isSpending, natureOf, spendingOf, type SummaryMap } from './transactions';
import type { Transaction } from './sheets';

/** Pure calculations behind the Overview insights. Nothing here reads the DOM, the locale or the store. */

const cents = (value: number) => Math.round(value * 100) / 100;
const abs = (row: Transaction) => Math.abs(row.amount);

/** Days since 1970-01-01 of an ISO day, in UTC so daylight saving never shifts a range. */
export function dayIndex(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}
export function isoFromIndex(index: number): string { return new Date(index * 86_400_000).toISOString().slice(0, 10); }
/** Number of days in an inclusive range with both bounds. */
export const spanDays = (range: Range) => dayIndex(range.to) - dayIndex(range.from) + 1;
const closed = (range: Range | null): range is Range => !!range && !!range.from && !!range.to && range.from <= range.to;

/** The range `periods` lengths earlier: one period back is the equal-length range right before it. */
export function shiftRange(range: Range, periods: number): Range {
  const length = spanDays(range);
  return { from: isoFromIndex(dayIndex(range.from) - length * periods), to: isoFromIndex(dayIndex(range.to) - length * periods) };
}

export interface Totals { incoming: number; outgoing: number; balance: number; reserve: number; invested: number; reserveCount: number; investedCount: number }
/**
 * Income, spending and the net money moved into the Reserva and Investimento groups (put in minus taken out, so it can be
 * negative). Income and spending follow `conta_no_resumo`; reserve and invested count every row of their group.
 */
export function flowTotals(rows: Transaction[], summary?: SummaryMap): Totals {
  const totals: Totals = { incoming: 0, outgoing: 0, balance: 0, reserve: 0, invested: 0, reserveCount: 0, investedCount: 0 };
  for (const row of rows) {
    if (isIncome(row, summary)) totals.incoming += abs(row);
    else if (isSpending(row, summary)) totals.outgoing += spendingOf(row, summary);
    else if (row.group === 'Reserva') { totals.reserve -= row.amount; totals.reserveCount += 1; }
    else if (row.group === 'Investimento') { totals.invested -= row.amount; totals.investedCount += 1; }
  }
  totals.incoming = cents(totals.incoming); totals.outgoing = cents(totals.outgoing);
  totals.reserve = cents(totals.reserve); totals.invested = cents(totals.invested);
  totals.balance = cents(totals.incoming - totals.outgoing);
  return totals;
}

/** A change against a baseline. `new` means the baseline was zero. */
export type Delta = { kind: 'new' } | { kind: 'change'; pct: number };
/** Null when both sides are zero. A negative baseline compares by its size, so the sign of `pct` is the direction of the change. */
export function delta(current: number, baseline: number): Delta | null {
  if (baseline === 0) return current === 0 ? null : { kind: 'new' };
  return { kind: 'change', pct: (current - baseline) / Math.abs(baseline) };
}

export interface Windows { previous?: Range; history?: Range[] }
/**
 * The equal-length ranges to compare a closed range with: the one right before it, and the three before that. Each is offered
 * only when the data reaches back to its first day, so a short history never produces a misleading baseline.
 */
export function comparisonWindows(range: Range | null, earliest: string): Windows {
  if (!closed(range) || !earliest) return {};
  const previous = shiftRange(range, 1);
  const history = [1, 2, 3].map((n) => shiftRange(range, n));
  return {
    previous: earliest <= previous.from ? previous : undefined,
    history: earliest <= history[2].from ? history : undefined,
  };
}
const earliestDate = (rows: Transaction[]) => rows.reduce((min, row) => row.date && (!min || row.date < min) ? row.date : min, '');
const within = (rows: Transaction[], range: Range) => rows.filter((row) => inRange(row.date, range.from, range.to));

export interface Comparison<T> { previous?: T; average?: T }
const fields: Array<keyof Totals> = ['incoming', 'outgoing', 'balance', 'reserve', 'invested', 'reserveCount', 'investedCount'];
/** Totals of the previous period and the average of the three before it. `all` holds every date, with the other filters applied. */
export function compareTotals(all: Transaction[], range: Range | null, summary?: SummaryMap): Comparison<Totals> {
  const windows = comparisonWindows(range, earliestDate(all));
  const result: Comparison<Totals> = {};
  if (windows.previous) result.previous = flowTotals(within(all, windows.previous), summary);
  if (windows.history) {
    const parts = windows.history.map((window) => flowTotals(within(all, window), summary));
    result.average = Object.fromEntries(fields.map((field) => [field, cents(parts.reduce((sum, part) => sum + part[field], 0) / parts.length)])) as unknown as Totals;
  }
  return result;
}

export interface CategoryRow { category: string; amount: number; share: number; previous: Delta | null; average: Delta | null }
/** Spending per category (an empty name is "uncategorized"), largest first. */
export function spendingByCategory(rows: Transaction[], summary?: SummaryMap): Array<{ category: string; amount: number }> {
  const map = new Map<string, number>();
  for (const row of rows) if (isSpending(row, summary)) map.set(row.category, (map.get(row.category) ?? 0) + spendingOf(row, summary));
  return [...map.entries()].map(([category, amount]) => ({ category, amount: cents(amount) })).sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));
}
/** Spending categories of a period with their share of the total and their change against earlier periods. */
export function categoryBreakdown(all: Transaction[], range: Range | null, summary?: SummaryMap): CategoryRow[] {
  const current = spendingByCategory(range ? within(all, range) : all, summary);
  // Shares are of the positive categories, so a net refund never pushes one above 100%.
  const total = current.reduce((sum, item) => sum + Math.max(0, item.amount), 0);
  const windows = comparisonWindows(range, earliestDate(all));
  const lookup = (window: Range) => new Map(spendingByCategory(within(all, window), summary).map((item) => [item.category, item.amount]));
  const previous = windows.previous ? lookup(windows.previous) : null;
  const history = windows.history?.map(lookup) ?? null;
  return current.map((item) => ({
    ...item,
    share: total ? Math.max(0, item.amount) / total : 0,
    previous: previous ? delta(item.amount, previous.get(item.category) ?? 0) : null,
    average: history ? delta(item.amount, history.reduce((sum, map) => sum + (map.get(item.category) ?? 0), 0) / history.length) : null,
  }));
}

export interface BankRow { bank: string; amount: number; share: number; color?: string; accounts: Array<{ label: string; amount: number }> }
/** Spending per bank (or card), largest first, with the accounts (`contas.apelido`) inside a bank that has more than one. */
export function spendingByBank(rows: Transaction[], summary?: SummaryMap): BankRow[] {
  const map = new Map<string, { amount: number; color?: string; accounts: Map<string, number> }>();
  let total = 0;
  for (const row of rows) {
    if (!isSpending(row, summary)) continue;
    const amount = spendingOf(row, summary);
    const item = map.get(row.account) ?? { amount: 0, color: row.color, accounts: new Map() };
    item.amount += amount;
    item.color ||= row.color;
    const label = row.accountLabel ?? '';
    item.accounts.set(label, (item.accounts.get(label) ?? 0) + amount);
    map.set(row.account, item);
  }
  total = [...map.values()].reduce((sum, item) => sum + Math.max(0, item.amount), 0);
  return [...map.entries()].sort(([, a], [, b]) => b.amount - a.amount).map(([bank, item]) => {
    const accounts = [...item.accounts.entries()].map(([label, amount]) => ({ label, amount: cents(amount) })).sort((a, b) => b.amount - a.amount);
    const detailed = accounts.length > 1 || !!accounts[0]?.label;
    return { bank, amount: cents(item.amount), share: total ? Math.max(0, item.amount) / total : 0, color: item.color, accounts: detailed ? accounts : [] };
  });
}

export interface NatureTotals { income: number; fixed: number; variable: number; undefined: number; fixedShare: number | null }
/** Income and spending by nature. The three spending amounts add up to the expense total. */
export function natureTotals(rows: Transaction[], summary?: SummaryMap): NatureTotals {
  const sums = { income: 0, fixed: 0, variable: 0, undefined: 0 };
  for (const row of rows) {
    const nature = natureOf(row, summary);
    if (nature) sums[nature] += nature === 'income' ? abs(row) : spendingOf(row, summary);
  }
  const income = cents(sums.income), fixed = cents(sums.fixed);
  return { income, fixed, variable: cents(sums.variable), undefined: cents(sums.undefined), fixedShare: income > 0 ? Math.max(0, fixed) / income : null };
}
