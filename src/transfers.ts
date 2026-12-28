import { isBillCategory, isTransferCategory, spendingGroups, transferGroup } from './cards';
import { plain } from './cells';
import type { Catalog } from './classify';
import type { Transaction } from './sheets';

/** Both sides of one movement between the user's own accounts. */
export interface TransferPair { out: Transaction; in: Transaction }
/** One line of the transaction list: a transaction, or a transfer pair shown as one. `date` is where the line sits. */
export type ListItem =
  | { kind: 'row'; date: string; row: Transaction }
  | { kind: 'transfer'; date: string; pair: TransferPair };

/** How many days apart the two sides may be, by category: a bill payment can take a few days to arrive. */
const maxDays = { transfer: 0, bill: 3 };
const kindOf = (row: Transaction) => isTransferCategory(row.category) ? 'transfer' : isBillCategory(row.category) ? 'bill' : undefined;
const nonNeutral = new Set(['Entrada', ...spendingGroups].map(plain));
const day = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
const cents = (amount: number) => Math.round(Math.abs(amount) * 100);
const eligible = (row: Transaction) => !!row.accountId && !!row.date && row.source?.kind !== 'cardCredit'
  && plain(row.group) === plain(transferGroup) && kindOf(row) !== undefined;
const matchKey = (row: Transaction) => `${kindOf(row)}|${cents(row.amount)}`;

/** Pairs outflows with inflows one to one, closest dates first. The result does not depend on the order of `rows`. */
export function pairTransfers(rows: Transaction[]): TransferPair[] {
  const inflows = new Map<string, Transaction[]>();
  for (const row of rows) {
    if (row.amount <= 0 || !eligible(row)) continue;
    const list = inflows.get(matchKey(row));
    if (list) list.push(row); else inflows.set(matchKey(row), [row]);
  }
  const candidates: Array<TransferPair & { distance: number }> = [];
  for (const out of rows) {
    if (out.amount >= 0 || !eligible(out)) continue;
    const limit = maxDays[kindOf(out)!];
    for (const other of inflows.get(matchKey(out)) ?? []) {
      const distance = Math.abs(day(out.date) - day(other.date));
      if (distance <= limit && other.accountId !== out.accountId) candidates.push({ out, in: other, distance });
    }
  }
  const order = (a: Transaction, b: Transaction) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  candidates.sort((a, b) => a.distance - b.distance || order(a.out, b.out) || order(a.in, b.in));
  const used = new Set<Transaction>(), pairs: TransferPair[] = [];
  for (const { out, in: other } of candidates) {
    if (used.has(out) || used.has(other)) continue;
    used.add(out).add(other);
    pairs.push({ out, in: other });
  }
  return pairs;
}

/** Both transaction ids of every pair point to it. */
export function pairsById(pairs: TransferPair[]): Map<string, TransferPair> {
  return new Map(pairs.flatMap((pair): Array<[string, TransferPair]> => [[pair.out.id, pair], [pair.in.id, pair]]));
}

// The list keys rows by identity, so a line keeps its object while its transactions do.
const lines = new WeakMap<Transaction, ListItem>();

/**
 * The lines for the matching rows, in their order. A pair is one line, placed where its first matching side is, even
 * when only one side matches the filters.
 */
export function listItems(matching: Transaction[], pairs: ReadonlyMap<string, TransferPair>): ListItem[] {
  const seen = new Set<TransferPair>();
  return matching.flatMap((row): ListItem[] => {
    const pair = pairs.get(row.id);
    if (pair) { if (seen.has(pair)) return []; seen.add(pair); }
    const cached = lines.get(row);
    const same = cached && (cached.kind === 'row' ? !pair : cached.pair.out === pair?.out && cached.pair.in === pair?.in);
    if (same) return [cached];
    const item: ListItem = pair ? { kind: 'transfer', date: row.date, pair } : { kind: 'row', date: row.date, row };
    lines.set(row, item);
    return [item];
  });
}

export const itemIds = (item: ListItem) => item.kind === 'row' ? [item.row.id] : [item.pair.out.id, item.pair.in.id];
/** Key of the draft shared by both sides; transaction ids have no line breaks. */
export const pairKey = (pair: TransferPair) => `${pair.out.id}\n${pair.in.id}`;

/** A group that counts as neither income nor spending. Only these are safe for both sides of a pair at once. */
export function isNeutralGroup(group: string): boolean {
  return group.split(/\s+\/\s+/).every((part) => part.trim() !== '' && !nonNeutral.has(plain(part)));
}

/** Categories that `categorias` puts in a neutral group. */
export function neutralCategories(names: string[], catalog: Catalog): string[] {
  return names.filter((name) => isNeutralGroup(catalog.groupOf.get(name.trim().toLowerCase()) ?? ''));
}
