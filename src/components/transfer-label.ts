import type { FinanceStore } from '../finance-store';
import type { Transaction } from '../sheets';
import type { TransferPair } from '../transfers';

/** One side of a transfer by name: the bank, plus the account label when both sides are at the same bank. */
export function sideName(pair: TransferPair, row: Transaction): string {
  const label = pair.out.account === pair.in.account ? row.accountLabel : '';
  return [row.account || '—', label].filter(Boolean).join(' · ');
}

/** "Transfer from A to B, 100.00", for accessible names. */
export function transferName(store: FinanceStore, pair: TransferPair): string {
  const name = store.t('transferName').replace('{from}', () => sideName(pair, pair.out)).replace('{to}', () => sideName(pair, pair.in));
  return `${name}, ${store.number(Math.abs(pair.out.amount))}`;
}
