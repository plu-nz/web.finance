import { Show } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { formatPercent } from '../insights-format';
import { BarList, type BarItem } from './BarList';
import { DeltaChip } from './DeltaChip';
import { Spent } from './Amount';
import '../styles/insights.css';

/** Shows the transactions of one category: the Transactions tab on a phone, the activity card on desktop. The period stays. */
export function openCategory(store: FinanceStore, category: string) {
  store.setFilter('category', category);
  if (store.narrow()) { store.setTab('transactions'); window.scrollTo(0, 0); return; }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('transactions')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

/** Spending per category, largest first. Each row opens that category's transactions. */
export function CategoryBreakdown(props: { store: FinanceStore }) {
  const s = () => props.store;
  const items = (): BarItem[] => {
    const rows = s().insights.categories();
    const max = Math.max(0, ...rows.map((row) => row.amount)) || 1;
    return rows.map((row) => ({
      id: row.category || '—',
      label: row.category || s().t('uncategorized'),
      amountText: row.amount > 0 ? `${s().number(row.amount)} · ${formatPercent(s().locale(), row.share)}` : <Spent store={props.store} value={row.amount} />,
      ratio: row.amount / max,
      // An empty category cannot be a filter, so that row only informs.
      onSelect: row.category ? () => openCategory(props.store, row.category) : undefined,
      current: !!row.category && s().filters().category === row.category,
      detail: <>
        <DeltaChip store={props.store} value={row.previous} label={s().t('deltaPrevious')} worseWhen="up" />
        <DeltaChip store={props.store} value={row.average} label={s().t('deltaAverage')} worseWhen="up" />
      </>,
    }));
  };
  return <Card class="insight-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('insightsEyebrow')}</p><h2>{s().t('spendingByCategory')}</h2></div></div>
    <Show when={items().length} fallback={<p class="empty-row">{s().t('noSpending')}</p>}>
      <p class="insight-hint">{s().t('categoryHint')}</p>
      <BarList label={s().t('spendingByCategory')} items={items()} limit={8} moreLabel={s().t('showAll')} lessLabel={s().t('showLess')} />
    </Show>
  </Card>;
}
