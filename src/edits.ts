import type { Catalog } from './classify';

/** Pure helpers of the edit forms. */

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
