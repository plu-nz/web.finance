import { keyOf } from './cells';
import { descriptionKey } from './rules';
import type { Transaction } from './sheets';

export const needsReview = (row: Transaction) => row.review === true;
export const reviewCount = (rows: Transaction[]) => rows.filter(needsReview).length;
export const reviewRows = (rows: Transaction[]) => rows.filter(needsReview);

export interface Suggestion { category: string; group: string; basis: 'description' | 'merchant' | 'document' }

/**
 * Category and group of the most recent row that was not left to the fallback and shares the normalized
 * description (preferred) or the counterparty document. Only rows in review get a suggestion.
 */
export function suggestFor(rows: Transaction[], row: Transaction): Suggestion | null {
  if (!needsReview(row)) return null;
  const decided = rows.filter((other) => other.id !== row.id && !needsReview(other) && other.source?.kind !== 'fallback' && other.category);
  const newest = (list: Transaction[]) => list.reduce<Transaction | null>((best, item) => !best || item.date > best.date ? item : best, null);
  const key = descriptionKey(row.description);
  const byDescription = key ? newest(decided.filter((other) => descriptionKey(other.description) === key)) : null;
  if (byDescription) return { category: byDescription.category, group: byDescription.group, basis: 'description' };
  const merchant = row.merchant ? descriptionKey(row.merchant) : '';
  const byMerchant = merchant ? newest(decided.filter((other) => other.merchant && descriptionKey(other.merchant) === merchant)) : null;
  if (byMerchant) return { category: byMerchant.category, group: byMerchant.group, basis: 'merchant' };
  const document = row.document ? keyOf(row.document) : '';
  const byDocument = document ? newest(decided.filter((other) => other.document && keyOf(other.document) === document)) : null;
  return byDocument ? { category: byDocument.category, group: byDocument.group, basis: 'document' } : null;
}
