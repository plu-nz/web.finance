import { For, Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { BankName } from './BankName';
import { LoadMore } from './LoadMore';
import { EditSheet } from './EditSheet';
import { createEditOpener } from './edit-opener';
import { TransferTitle } from './TransferTitle';
import { transferName } from './transfer-label';
import type { ListItem, TransferPair } from '../transfers';

/**
 * Desktop layout: a read-only table. A row or its name opens the sheet, where all editing happens; a transfer between
 * own accounts is one line. In selection mode a row click selects instead, and the name still opens the sheet.
 */
export function TransactionTable(props: { store: FinanceStore }) {
  const s = () => props.store;
  const t = (key: Parameters<FinanceStore['t']>[0]) => s().t(key);
  const { editing, edit, closeEdit } = createEditOpener(s);
  // The name button is the keyboard way in; this only widens the mouse target. Controls handle their own clicks, and
  // a click that ends a text selection is not a request to open.
  const rowClick = (event: MouseEvent, item: ListItem, id: string) => {
    if ((event.target as Element).closest('button, input') || window.getSelection()?.toString()) return;
    if (s().selecting()) s().toggleSelected(item); else edit(id);
  };
  const selectCell = (item: ListItem, name: () => string) => <Show when={s().selecting()}><td class="select-cell"><input type="checkbox" aria-label={`${t('selectRow')}: ${name()}`} checked={s().isSelected(item)} onChange={() => s().toggleSelected(item)} /></td></Show>;
  const categoryCell = (item: ListItem, category: () => string, review: () => boolean) => <td>{category() || '—'}
    <Show when={review()}> · <em class="review-tag">{t('reviewBadge')}</em></Show>
    <Show when={s().hasDraft(item)}> <span class="tx-row-pending"><i aria-hidden="true" />{t('pending')}</span></Show></td>;
  const transferLine = (item: ListItem, pair: TransferPair) => <tr class="tx-line" onClick={(event) => rowClick(event, item, pair.out.id)}>
    {selectCell(item, () => transferName(props.store, pair))}
    <td class="description-cell"><button type="button" class="tx-name" data-tx-id={pair.out.id} data-tx-in={pair.in.id} aria-haspopup="dialog" aria-label={transferName(props.store, pair)} onClick={() => edit(pair.out.id)}><TransferTitle pair={pair} /></button></td>
    <td class="date-cell">{s().date(item.date)}</td>
    <td class="bank-cell"><Show when={pair.out.account !== pair.in.account && (pair.out.accountLabel || pair.in.accountLabel)} fallback="—"><small>{pair.out.accountLabel || pair.out.account}<span aria-hidden="true"> → </span>{pair.in.accountLabel || pair.in.account}</small></Show></td>
    <td class="amount-cell transfer-amount">{s().number(Math.abs(pair.out.amount))}</td>
    {categoryCell(item, () => s().pairDraft(pair).category, () => !!(pair.out.review || pair.in.review))}
  </tr>;
  return <>
  <div class="table-scroll">
    <table>
      <thead><tr><Show when={s().selecting()}><th class="select-cell"><input type="checkbox" aria-label={t('selectAll')} checked={s().allShownSelected()} onChange={s().selectAllShown} /></th></Show><th>{t('description')}</th><th>{t('date')}</th><th>{t('account')}</th><th>{t('amount')}</th><th>{t('category')}</th></tr></thead>
      <tbody>
        <Show when={s().visibleRows().length} fallback={<tr><td colspan={s().selecting() ? 6 : 5} class="empty-row">{s().connected() ? t('noRows') : t('noConnection')}</td></tr>}>
          <For each={s().page().shown}>{(item) => {
            if (item.kind === 'transfer') return transferLine(item, item.pair);
            const row = item.row;
            return <tr class="tx-line" onClick={(event) => rowClick(event, item, row.id)}>
              {selectCell(item, () => row.description)}
              <td class="description-cell"><button type="button" class="tx-name" data-tx-id={row.id} aria-haspopup="dialog" aria-label={row.description ? undefined : `${t('transactionDetails')}: ${s().date(row.date)}, ${row.amount >= 0 ? '+' : '−'} ${s().number(Math.abs(row.amount))}`} onClick={() => edit(row.id)}>{row.description || '—'}</button></td>
              <td class="date-cell">{s().date(row.date)}</td>
              <td class="bank-cell"><BankName name={row.account} color={row.color} /><Show when={row.accountLabel}><small> · {row.accountLabel}</small></Show></td>
              <td class={`amount-cell ${row.amount >= 0 ? 'positive' : 'negative'}`}>{row.amount >= 0 ? '+' : '−'} {s().number(Math.abs(row.amount))}</td>
              {categoryCell(item, () => s().draftFor(row).category, () => !!row.review)}
            </tr>;
          }}</For>
        </Show>
      </tbody>
    </table>
  </div>
  <LoadMore store={props.store} />
  <EditSheet store={props.store} id={editing()} onClose={closeEdit} />
  </>;
}
