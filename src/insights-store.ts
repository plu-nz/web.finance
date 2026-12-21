import { createMemo } from 'solid-js';
import { filterTransactions, type Filters, type SummaryMap } from './transactions';
import type { Transaction } from './sheets';
import { buildFlow, categoryBreakdown, compareTotals, dailyHeatmap, flowTotals, headline, spendingByBank, todayIso, topCounterparties } from './insights';

/**
 * Derived Overview insights. All of them follow the period, bank and search filters. The totals, text summary, heatmap, ranking,
 * banks and flow also follow the category filter; the category list ignores it so you can still see every category.
 * Comparisons need a period with both dates and enough history behind it, and are left out otherwise.
 */
export function createInsights(source: { transactions: () => Transaction[]; filters: () => Filters; locale: () => string; filtered: () => Transaction[]; summary: () => SummaryMap }) {
  const range = () => { const { from, to } = source.filters(); return from || to ? { from, to } : null; };
  /** Every date, with bank, search and category filters. */
  const allDates = createMemo(() => filterTransactions(source.transactions(), { ...source.filters(), from: '', to: '' }, source.locale()));
  /** Every date and category, with bank and search filters. */
  const allCategories = createMemo(() => filterTransactions(source.transactions(), { ...source.filters(), from: '', to: '', category: '' }, source.locale()));
  const totals = createMemo(() => flowTotals(source.filtered(), source.summary()));
  const comparison = createMemo(() => compareTotals(allDates(), range(), source.summary()));
  const categories = createMemo(() => categoryBreakdown(allCategories(), range(), source.summary()));
  // The text summary names the biggest category of the filtered rows, so it uses their own breakdown.
  const filteredCategories = createMemo(() => categoryBreakdown(source.filtered(), null, source.summary()));
  const text = createMemo(() => headline(totals(), filteredCategories()));
  const heatmap = createMemo(() => dailyHeatmap(source.filtered(), range() ?? { from: '', to: '' }, todayIso(), source.summary()));
  const ranking = createMemo(() => topCounterparties(source.filtered(), source.summary()));
  const banks = createMemo(() => spendingByBank(source.filtered(), source.summary()));
  const flow = createMemo(() => buildFlow(source.filtered(), source.summary()));
  return { totals, comparison, categories, headline: text, heatmap, ranking, banks, flow };
}
export type Insights = ReturnType<typeof createInsights>;
