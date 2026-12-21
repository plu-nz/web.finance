import { Show } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

export function SummaryGrid(props: { store: FinanceStore }) {
  const s = () => props.store;
  const totals = () => s().totals();
  const balance = () => `${totals().balance < 0 ? '−' : '+'} ${s().number(Math.abs(totals().balance))}`;
  return <Show when={!s().narrow()} fallback={
    <section class="summary-phone" aria-label={s().t('overview')}>
      <Card class="hero-card">
        <p>{s().t('net')}</p>
        <strong class={totals().balance < 0 ? 'negative' : 'positive'}>{balance()}</strong>
        <small>{s().t('netHint')}</small>
      </Card>
      <dl class="summary-row">
        <div><dt>{s().t('entries')}</dt><dd class="positive">+ {s().number(totals().incoming)}</dd></div>
        <div><dt>{s().t('expenses')}</dt><dd class="negative">− {s().number(totals().outgoing)}</dd></div>
        <div><dt>{s().t('count')}</dt><dd>{s().count(s().filtered().length)}</dd></div>
      </dl>
    </section>
  }>
    <section class="summary-grid" aria-label={s().t('overview')}>
      <Card class="summary-card"><span class="summary-mark income-mark" aria-hidden="true">↗</span><p>{s().t('entries')}</p><strong class="positive">+ {s().number(totals().incoming)}</strong><small>{s().periodText()}</small></Card>
      <Card class="summary-card"><span class="summary-mark expense-mark" aria-hidden="true">↘</span><p>{s().t('expenses')}</p><strong class="negative">− {s().number(totals().outgoing)}</strong><small>{s().periodText()}</small></Card>
      <Card class="summary-card"><span class="summary-mark balance-mark" aria-hidden="true">≈</span><p>{s().t('net')}</p><strong class={totals().balance < 0 ? 'negative' : 'positive'}>{balance()}</strong><small>{s().t('netHint')}</small></Card>
      <Card class="summary-card"><span class="summary-mark count-mark" aria-hidden="true">#</span><p>{s().t('count')}</p><strong>{s().count(s().filtered().length)}</strong><small>{s().periodText()}</small></Card>
    </section>
  </Show>;
}
