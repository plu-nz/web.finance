import { Show } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { formatPercent } from '../insights-format';
import { BarList, type BarItem } from './BarList';
import { Spent } from './Amount';
import '../styles/insights.css';

/** The ten counterparties that received the most money, net of refunds: the company name when known, otherwise a cleaned description. */
export function TopDestinations(props: { store: FinanceStore }) {
  const s = () => props.store;
  const items = (): BarItem[] => {
    const rows = s().insights.ranking().rows;
    const max = rows[0]?.amount || 1;
    return rows.map((row, index) => ({
      id: `${index}:${row.name}`,
      label: `${index + 1}. ${row.name || '—'}`,
      amountText: `${s().number(row.amount)} · ${formatPercent(s().locale(), row.share)}`,
      ratio: row.amount / max,
      detail: <span class="delta-label">{s().count(row.count)}×</span>,
    }));
  };
  const ranking = () => s().insights.ranking();
  return <Card class="insight-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('insightsEyebrow')}</p><h2>{s().t('topDestinations')}</h2></div></div>
    <Show when={items().length || ranking().credits < 0} fallback={<p class="empty-row">{s().t('noSpending')}</p>}>
      <BarList label={s().t('topDestinations')} items={items()} limit={10} moreLabel={s().t('showAll')} lessLabel={s().t('showLess')} />
      <Show when={ranking().others > 0}><p class="insight-total"><span>{s().t('otherDestinations')}</span><span>{s().number(ranking().others)}</span></p></Show>
      <Show when={ranking().credits < 0}><p class="insight-total"><span>{s().t('excessRefunds')}</span><span class="positive">{s().number(-ranking().credits)}</span></p></Show>
      <p class="insight-total"><span>{s().t('periodSpending')}</span><strong><Spent store={props.store} value={ranking().total} /></strong></p>
    </Show>
  </Card>;
}
