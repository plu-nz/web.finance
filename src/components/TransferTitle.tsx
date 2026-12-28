import { Show } from 'solid-js';
import type { Transaction } from '../sheets';
import type { TransferPair } from '../transfers';
import { BankName } from './BankName';

/** "Bank A → Bank B", the paying side first, in bank colors. */
export function TransferTitle(props: { pair: TransferPair }) {
  const side = (row: () => Transaction) => <><BankName name={row().account} color={row().color} />
    <Show when={props.pair.out.account === props.pair.in.account && row().accountLabel}>{(label) => ` · ${label()}`}</Show></>;
  return <>{side(() => props.pair.out)}<span aria-hidden="true"> → </span>{side(() => props.pair.in)}</>;
}
