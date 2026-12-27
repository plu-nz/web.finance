import type { Catalog } from './classify';
import type { SpendingNature } from './nature';
import { detectRecurring } from './recurring';
import { isSpending, type SummaryMap } from './transactions';
import type { AdjustmentEntry, Transaction } from './sheets';

/** Pure rules of what an edit writes. */

/** `nature`: undefined = not touched, '' = back to automatic. */
export interface Draft { category: string; group: string; nature?: SpendingNature | '' }

/** Category names for a dropdown: the list in its own order, plus the current value when it is not there. */
export function categoryOptions(list: string[], current: string): string[] {
  const options = [...new Set(list)];
  if (current && !options.includes(current)) options.push(current);
  return options;
}

/** The group `categorias` gives a category, or '' when unknown. `A / B` means A for outflows and B for inflows. */
export function groupForCategory(catalog: Catalog, category: string, inflow: boolean): string {
  const value = catalog.groupOf.get(category.trim().toLowerCase()) ?? '';
  const parts = value.split(/\s+\/\s+/);
  return (parts.length >= 2 ? parts[inflow ? 1 : 0] : value).trim();
}

const entry = (id: string, category: string, group: string, nature: SpendingNature | '' | undefined): AdjustmentEntry =>
  nature ? { id, category, group, nature } : { id, category, group };

/**
 * The `ajustes` row for one edited transaction. The newest row wins as a whole, so a category edit carries the explicit
 * nature over, and a nature-only edit carries the previous adjustment's category and group (blank without one).
 */
export function planEdit(row: Transaction, draft: Draft, summary?: SummaryMap): { entry: AdjustmentEntry; natureOnly: boolean } {
  const previous = row.adjustment;
  const spending = isSpending({ ...row, category: draft.category, group: draft.group }, summary);
  const kept = previous?.nature ?? '';
  const chosen = draft.nature === undefined || !spending ? kept : draft.nature;
  const natureOnly = chosen !== kept && draft.category === row.category && draft.group === (row.group || 'Gasto');
  return {
    natureOnly,
    entry: natureOnly ? entry(row.id, previous?.category ?? '', previous?.group ?? '', chosen) : entry(row.id, draft.category.trim(), draft.group, chosen),
  };
}

/** A blank `category` keeps each row's own; `nature` undefined keeps each row's own too. */
export interface BatchEdit { category: string; group: string; nature?: SpendingNature | '' }
export function planBatch(rows: Transaction[], edit: BatchEdit, summary?: SummaryMap): AdjustmentEntry[] {
  return rows.flatMap((row) => {
    const category = edit.category.trim();
    const target = category ? { category, group: edit.group } : { category: row.category, group: row.group };
    const spending = isSpending({ ...row, ...target }, summary);
    const kept = row.adjustment?.nature ?? '';
    const chosen = edit.nature === undefined || !spending ? kept : edit.nature;
    if (category) return [entry(row.id, category, edit.group, chosen)];
    if (chosen === kept) return [];
    return [entry(row.id, row.adjustment?.category ?? '', row.adjustment?.group ?? '', chosen)];
  });
}

/**
 * Ids worth suggesting as fixed: undefined or variable spending in a series found by `detectRecurring`, or paid in
 * installments, unless the user already set the nature.
 */
export function fixedSuggestions(rows: Transaction[], today: Date, summary?: SummaryMap): Set<string> {
  const series = new Set(detectRecurring(rows, today, summary).items.flatMap((item) => item.ids));
  return new Set(rows.filter((row) => (series.has(row.id) || row.installment) && !row.refund && !row.natureExplicit
    && row.nature !== 'fixed' && isSpending(row, summary)).map((row) => row.id));
}

