import { createMemo } from 'solid-js';
import { filterTransactions, type Filters, type SummaryMap } from './transactions';
import type { Transaction } from './sheets';
import { categoryBreakdown, compareTotals, flowTotals, natureTotals, spendingByBank } from './insights';

/**
 * Derived Overview insights. All of them follow the period, bank, search and nature filters. The totals, natures and
 * banks also follow the category filter; the category list ignores it so you can still see every category.
 * Comparisons need a period with both dates and enough history behind it, and are left out otherwise.
 */
export function createInsights(source: { transactions: () => Transaction[]; filters: () => Filters; locale: () => string; filtered: () => Transaction[]; summary: () => SummaryMap }) {
  const range = () => { const { from, to } = source.filters(); return from || to ? { from, to } : null; };
  /** Every date, with bank, search and category filters. */
  const allDates = createMemo(() => filterTransactions(source.transactions(), { ...source.filters(), from: '', to: '' }, source.locale(), source.summary()));
  /** Every date and category, with bank and search filters. */
  const allCategories = createMemo(() => filterTransactions(source.transactions(), { ...source.filters(), from: '', to: '', category: '' }, source.locale(), source.summary()));
  const totals = createMemo(() => flowTotals(source.filtered(), source.summary()));
  const comparison = createMemo(() => compareTotals(allDates(), range(), source.summary()));
  const categories = createMemo(() => categoryBreakdown(allCategories(), range(), source.summary()));
  const natures = createMemo(() => natureTotals(source.filtered(), source.summary()));
  const banks = createMemo(() => spendingByBank(source.filtered(), source.summary()));
  return { totals, comparison, categories, natures, banks };
}
export type Insights = ReturnType<typeof createInsights>;
