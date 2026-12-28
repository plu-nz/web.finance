import { Show, createUniqueId } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import type { Transaction } from '../sheets';
import type { TransferPair } from '../transfers';
import { BankName } from './BankName';
import { TransactionDetails } from './TransactionDetails';

export type Side = 'out' | 'in';

/** The two transactions of a transfer, each with its details and a way to edit it alone. */
export function TransferSides(props: { store: FinanceStore; pair: TransferPair; onEdit: (side: Side) => void }) {
  return <>
    <TransferSide store={props.store} row={props.pair.out} side="out" onEdit={props.onEdit} />
    <TransferSide store={props.store} row={props.pair.in} side="in" onEdit={props.onEdit} />
  </>;
}

function TransferSide(props: { store: FinanceStore; row: Transaction; side: Side; onEdit: (side: Side) => void }) {
  const s = () => props.store;
  const heading = createUniqueId();
  const title = () => s().t(props.side === 'out' ? 'transferOut' : 'transferIn');
  return <section class="transfer-side" aria-labelledby={heading}>
    <h3 id={heading}>{title()}</h3>
    <div class="edit-summary">
      <strong>{props.row.description || '—'}</strong>
      <span>{s().date(props.row.date)} · <BankName name={props.row.account} color={props.row.color} />{props.row.accountLabel ? ` · ${props.row.accountLabel}` : ''}</span>
    </div>
    <Show when={s().sourceText(props.row)}>{(text) => <p class="why-line"><span>{s().t('sourceTitle')}</span>{text()}</p>}</Show>
    <TransactionDetails store={props.store} row={props.row} />
    <Button size="sm" variant="outline" class="transfer-edit" data-edit-side={props.side} aria-label={`${s().t('editOnlyThis')}: ${title()}`} onClick={() => props.onEdit(props.side)}>{s().t('editOnlyThis')}</Button>
  </section>;
}
