import { For, Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { groupByDay } from '../transactions';
import { EditSheet } from './EditSheet';
import { AccountName } from './BankName';
import { DirectionAmount } from './Amount';
import { LoadMore } from './LoadMore';
import { createEditOpener } from './edit-opener';
import { TransferTitle } from './TransferTitle';
import { transferAmountClass, transferDescription, transferName } from './transfer-label';
import type { ListItem, TransferPair } from '../transfers';
import type { Transaction } from '../sheets';

/** Phone layout: compact rows grouped by day, a transfer between own accounts as one. Tapping a row opens the edit sheet. */
export function TransactionList(props: { store: FinanceStore }) {
  const s = () => props.store;
  const { editing, edit, closeEdit } = createEditOpener(s);
  // Selection mode turns a row into a checkbox; otherwise it opens the sheet.
  const action = (item: ListItem, name: string, label?: string) => s().selecting()
    ? { role: 'checkbox' as const, 'aria-checked': s().isSelected(item) ? 'true' as const : 'false' as const, 'aria-label': `${s().t('selectRow')}: ${name}` }
    : { 'aria-haspopup': 'dialog' as const, 'aria-label': label };
  const press = (item: ListItem, id: string) => s().selecting() ? s().toggleSelected(item) : edit(id);
  const check = (item: ListItem) => <Show when={s().selecting()}><span class="tx-check" data-checked={s().isSelected(item)} aria-hidden="true" /></Show>;
  const pending = (item: ListItem) => <Show when={s().hasDraft(item)}><span class="tx-row-pending"><i aria-hidden="true" />{s().t('pending')}</span></Show>;
  const rowLine = (item: ListItem, row: Transaction) => <button type="button" class="tx-row" data-tx-id={row.id} {...action(item, row.description)} onClick={() => press(item, row.id)}>
    <strong class="tx-row-title">{check(item)}{row.description || '—'}</strong>
    <span class={`tx-row-amount amount-cell ${row.amount >= 0 ? 'positive' : 'negative'}`}><DirectionAmount store={props.store} value={row.amount} /></span>
    <span class="tx-row-meta"><AccountName row={row} /> · {s().drafts()[row.id]?.category ?? row.category}<Show when={row.review}> · <em class="review-tag">{s().t('reviewBadge')}</em></Show></span>
    {pending(item)}
  </button>;
  const transferLine = (item: ListItem, pair: TransferPair) => {
    const category = () => s().pairDraft(pair).category;
    const review = () => pair.out.review || pair.in.review;
    // The visible row is read as one sentence, so the arrow has words.
    const label = () => [transferName(props.store, pair), category(), review() ? s().t('reviewBadge') : '', s().hasDraft(item) ? s().t('pending') : ''].filter(Boolean).join(', ');
    return <button type="button" class="tx-row" data-tx-id={pair.out.id} data-tx-in={pair.in.id} {...action(item, label(), label())} onClick={() => press(item, pair.out.id)}>
      <strong class="tx-row-title is-transfer">{check(item)}{transferDescription(props.store, pair)}</strong>
      <span class={`tx-row-amount amount-cell ${transferAmountClass(pair)}`}>{s().number(Math.abs(pair.out.amount))}</span>
      <span class="tx-row-meta is-transfer"><TransferTitle pair={pair} /> · {category()}<Show when={review()}> · <em class="review-tag">{s().t('reviewBadge')}</em></Show></span>
      {pending(item)}
    </button>;
  };
  return <Show when={s().visibleRows().length} fallback={<p class="empty-row">{s().connected() ? s().t('noRows') : s().t('noConnection')}</p>}>
    <For each={groupByDay(s().page().shown)}>{(day) => <section class="tx-day" aria-label={s().date(day.date)}>
      <h3>{s().day(day.date)}</h3>
      <ul class="tx-list">
        <For each={day.rows}>{(item) => <li>{item.kind === 'row' ? rowLine(item, item.row) : transferLine(item, item.pair)}</li>}</For>
      </ul>
    </section>}</For>
    <LoadMore store={props.store} />
    <EditSheet store={props.store} id={editing()} onClose={closeEdit} />
  </Show>;
}
