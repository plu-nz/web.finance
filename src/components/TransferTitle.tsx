import type { Transaction } from '../sheets';
import { sideName } from '../account-name';
import type { TransferPair } from '../transfers';
import { BankName } from './BankName';

/** "A → B", the paying side first, each side in its color, even when both share a name: the bank column and phone line of a transfer, and the dialog title. */
export function TransferTitle(props: { pair: TransferPair }) {
  const side = (row: () => Transaction) => <BankName name={sideName(props.pair, row()).name} color={sideName(props.pair, row()).color} />;
  return <>{side(() => props.pair.out)}<span aria-hidden="true"> → </span>{side(() => props.pair.in)}</>;
}
