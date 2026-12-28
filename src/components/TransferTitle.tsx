import { For, Show } from 'solid-js';
import { transferSides } from '../account-name';
import type { TransferPair } from '../transfers';
import { BankName } from './BankName';

/** "A → B", the paying side first, each side in its color, or one name: the bank column and phone line of a transfer, and the dialog title. */
export function TransferTitle(props: { pair: TransferPair }) {
  return <For each={transferSides(props.pair)}>{(side, index) => <>
    <Show when={index() > 0}><span aria-hidden="true"> → </span></Show><BankName name={side.name} color={side.color} />
  </>}</For>;
}
