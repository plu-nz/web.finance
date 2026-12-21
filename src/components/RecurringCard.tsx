import { For, Show, createMemo } from 'solid-js';
import { Badge, Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import type { Transaction } from '../sheets';
import { detectRecurring } from '../recurring';

/** Monthly charges found in the loaded history, with next expected date and yearly cost. */
export function RecurringCard(props: { store: FinanceStore; rows: Transaction[] }) {
  const s = () => props.store;
  const report = createMemo(() => detectRecurring(props.rows, new Date(), s().catalog().summary));
  const percent = (value: number) => `${value > 0 ? '+' : '−'}${Math.round(Math.abs(value) * 100)}%`;
  return <Card class="planning-card" id="recurring">
    <div class="section-title"><div><p class="eyebrow">{s().t('planningEyebrow')}</p><h2>{s().t('recurring')}</h2></div><span class="count-pill">{report().items.length}</span></div>
    <Show when={report().items.length} fallback={<p class="plan-empty">{s().t('recurringEmpty')}</p>}>
      <p class="plan-hint">{s().t('recurringHint')}</p>
      <ul class="plan-list">
        <For each={report().items}>{(item) => <li class="plan-item">
          <span class="plan-main"><strong>{item.name}</strong>
            <span class="plan-meta">{s().t('recurringLast')} {s().date(item.lastDate)} · {s().t('recurringNext')} {s().date(item.nextDate)} · {item.months} {s().t('monthsSeen')}</span>
            <Show when={item.priceChanged}><Badge tone="warning">{s().t('priceChanged')} {percent(item.change)}</Badge></Show>
          </span>
          <span class="plan-amount"><strong>{s().number(item.monthly)}</strong><small>{s().number(item.yearly)} / {s().t('recurringYearly').toLowerCase()}</small></span>
        </li>}</For>
      </ul>
      <dl class="plan-totals"><div><dt>{s().t('recurringMonthly')}</dt><dd>{s().number(report().monthly)}</dd></div><div><dt>{s().t('recurringYearly')}</dt><dd>{s().number(report().yearly)}</dd></div></dl>
    </Show>
  </Card>;
}
