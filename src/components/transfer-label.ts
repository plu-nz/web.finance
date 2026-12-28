import { transferSides } from '../account-name';
import { isBillCategory } from '../cards';
import type { FinanceStore } from '../finance-store';
import type { TransferPair } from '../transfers';

/** The fixed description of a transfer line; a card bill payment says so, because it is not a plain transfer. */
export function transferDescription(store: FinanceStore, pair: TransferPair): string {
  return store.t(isBillCategory(pair.out.category) ? 'billPaymentDescription' : 'transferDescription');
}

/** Color class of a pair's amount: a card bill payment is told apart from a plain transfer. */
export function transferAmountClass(pair: TransferPair): string {
  return isBillCategory(pair.out.category) ? 'transfer-amount is-bill' : 'transfer-amount';
}

/** "Transfer between accounts, from A to B, 100.00", or "Card bill payment, A, 100.00", for accessible names. */
export function transferName(store: FinanceStore, pair: TransferPair): string {
  const [from, to] = transferSides(pair).map((side) => side.name || '—');
  const name = to === undefined
    ? `${transferDescription(store, pair)}, ${from}`
    : store.t('transferName').replace('{description}', () => transferDescription(store, pair)).replace('{from}', () => from).replace('{to}', () => to);
  return `${name}, ${store.number(Math.abs(pair.out.amount))}`;
}
