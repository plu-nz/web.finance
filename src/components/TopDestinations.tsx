import { Show } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { formatPercent } from '../insights-format';
import { BarList, type BarItem } from './BarList';
import '../styles/insights.css';

/** The ten counterparties that received the most money: the company name when known, otherwise a cleaned description. */
export function TopDestinations(props: { store: FinanceStore }) {
  const s = () => props.store;
  const items = (): BarItem[] => {
    const rows = s().insights.ranking();
    const max = rows[0]?.amount || 1;
    return rows.map((row, index) => ({
      id: `${index}:${row.name}`,
      label: `${index + 1}. ${row.name || '—'}`,
      amountText: `${s().number(row.amount)} · ${formatPercent(s().locale(), row.share)}`,
      ratio: row.amount / max,
      detail: <span class="delta-label">{s().count(row.count)}×</span>,
    }));
  };
  return <Card class="insight-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('insightsEyebrow')}</p><h2>{s().t('topDestinations')}</h2></div></div>
    <Show when={items().length} fallback={<p class="empty-row">{s().t('noSpending')}</p>}>
      <BarList label={s().t('topDestinations')} items={items()} limit={10} moreLabel={s().t('showAll')} lessLabel={s().t('showLess')} />
    </Show>
  </Card>;
}
