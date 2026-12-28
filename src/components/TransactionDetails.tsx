import { For } from 'solid-js';
import { detailFields } from '../details';
import type { FinanceStore } from '../finance-store';
import type { Transaction } from '../sheets';

/** The details of one transaction, beyond the sheet summary. */
export function TransactionDetails(props: { store: FinanceStore; row: Transaction }) {
  return <dl class="tx-details">
    <For each={detailFields(props.row, props.store)} keyed={(field) => field.label}>{(field) => <div><dt>{props.store.t(field().label)}</dt><dd>{field().value}</dd></div>}</For>
  </dl>;
}
