import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

export function SummaryGrid(props: { store: FinanceStore }) {
  const s = () => props.store;
  const totals = () => s().totals();
  return <section class="summary-grid" aria-label={s().t('overview')}>
    <Card class="summary-card"><span class="summary-mark income-mark" aria-hidden="true">↗</span><p>{s().t('entries')}</p><strong class="positive">+ {s().number(totals().incoming)}</strong><small>{s().t('period')}</small></Card>
    <Card class="summary-card"><span class="summary-mark expense-mark" aria-hidden="true">↘</span><p>{s().t('expenses')}</p><strong class="negative">− {s().number(totals().outgoing)}</strong><small>{s().t('period')}</small></Card>
    <Card class="summary-card"><span class="summary-mark balance-mark" aria-hidden="true">≈</span><p>{s().t('net')}</p><strong class={totals().balance < 0 ? 'negative' : 'positive'}>{totals().balance < 0 ? '−' : '+'} {s().number(Math.abs(totals().balance))}</strong><small>{s().t('netHint')}</small></Card>
    <Card class="summary-card"><span class="summary-mark count-mark" aria-hidden="true">#</span><p>{s().t('count')}</p><strong>{s().count(s().filtered().length)}</strong><small>{s().t('period')}</small></Card>
  </section>;
}
