import { For, Show, createMemo } from 'solid-js';
import { Card } from '@plunz/storybook';
import { formatMonthLong } from '../format';
import type { FinanceStore } from '../finance-store';
import type { Transaction } from '../sheets';
import { projectInstallments } from '../installments';

/** Installment purchases still being paid and the bills they add to the coming months. Hidden for legacy workbooks. */
export function InstallmentsCard(props: { store: FinanceStore; rows: Transaction[] }) {
  const s = () => props.store;
  const report = createMemo(() => projectInstallments(props.rows, new Date(), s().catalog().summary));
  // Only the transacoes layout carries installments; legacy rows have no account id.
  const supported = () => report().purchases.length > 0 || s().transactions().some((row) => row.accountId);
  const peak = () => Math.max(1, ...report().months.map((month) => month.total));
  return <Show when={supported()}>
    <Card class="planning-card" id="installments">
      <div class="section-title"><div><p class="eyebrow">{s().t('planningEyebrow')}</p><h2>{s().t('installments')}</h2></div><span class="count-pill">{report().purchases.length}</span></div>
      <Show when={report().purchases.length || report().months.length} fallback={<p class="plan-empty">{s().t('installmentsEmpty')}</p>}>
        <p class="plan-hint">{s().t('installmentsHint')}</p>
        <h3 class="plan-subtitle">{s().t('installmentsMonths')}</h3>
        <ul class="plan-list">
          <For each={report().months}>{(month) => <li class="plan-month">
            <span class="plan-month-head"><strong>{formatMonthLong(s().locale(), month.month)}</strong><strong>{s().number(month.total)}</strong></span>
            <span class="plan-bar" aria-hidden="true"><i style={{ width: `${Math.max(2, month.total / peak() * 100)}%` }} /></span>
            <span class="plan-meta"><For each={month.cards}>{(card, index) => <>{index() > 0 ? ' · ' : ''}{card.card} {s().number(card.total)}{card.due ? ` (${s().t('installmentsDue')} ${s().date(card.due)})` : ''}</>}</For></span>
          </li>}</For>
        </ul>
        <Show when={report().purchases.length}><h3 class="plan-subtitle">{s().t('installmentsPurchases')}</h3></Show>
        <ul class="plan-list">
          <For each={report().purchases}>{(item) => <li class="plan-item">
            <span class="plan-main"><strong>{item.description}</strong>
              <span class="plan-meta">{item.number} {s().t('installmentsOf')} {item.total} · {item.card} · {item.remaining} {s().t('installmentsLeft')}</span></span>
            <span class="plan-amount"><strong>{s().number(item.amount)}</strong></span>
          </li>}</For>
        </ul>
        <Show when={report().purchases.length}><dl class="plan-totals"><div><dt>{s().t('installmentsRemaining')}</dt><dd>{s().number(report().remaining)}</dd></div></dl></Show>
      </Show>
    </Card>
  </Show>;
}
