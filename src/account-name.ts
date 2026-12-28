import { isBillCategory } from './cards';
import type { Transaction } from './sheets';
import type { TransferPair } from './transfers';

export interface AccountName { name: string; color?: string }

/** How a row names its account: an account with its own color goes by its `apelido`, any other by its bank. */
export function accountName(row: Transaction): AccountName {
  return row.accountColor
    ? { name: row.accountLabel || row.account, color: row.accountColor }
    : { name: row.account, color: row.color };
}

/**
 * One side of a transfer. A card bill payment is named like any row, by bank. In other transfers within one bank the
 * bank name says nothing, so the account label stands alone.
 */
export function sideName(pair: TransferPair, row: Transaction): AccountName {
  if (pair.out.account !== pair.in.account || isBillCategory(pair.out.category)) return accountName(row);
  return { name: row.accountLabel || row.account, color: row.accountColor || row.color };
}

/** The names a transfer line shows: the paying side first, or one name when a bill payment stays under it. */
export function transferSides(pair: TransferPair): AccountName[] {
  const out = sideName(pair, pair.out), other = sideName(pair, pair.in);
  return isBillCategory(pair.out.category) && out.name === other.name ? [out] : [out, other];
}
