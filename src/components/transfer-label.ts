import { sideName } from '../account-name';
import type { FinanceStore } from '../finance-store';
import type { TransferPair } from '../transfers';

/** "Transfer from A to B, 100.00", for accessible names. */
export function transferName(store: FinanceStore, pair: TransferPair): string {
  const name = store.t('transferName').replace('{from}', () => sideName(pair, pair.out).name || '—').replace('{to}', () => sideName(pair, pair.in).name || '—');
  return `${name}, ${store.number(Math.abs(pair.out.amount))}`;
}
