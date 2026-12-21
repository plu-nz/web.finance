/** Quick date ranges for the global period filter. All math uses local calendar days. */
export type Preset = '7d' | '30d' | 'month' | 'lastMonth' | '90d' | 'year' | 'all';
export const presets: readonly Preset[] = ['7d', '30d', 'month', 'lastMonth', '90d', 'year', 'all'];
export const defaultPreset: Preset = '30d';

export interface Range { from: string; to: string }

/** `YYYY-MM-DD` of a local calendar day. */
export function isoDay(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * The inclusive range of a preset as of `today`. "30 days" is today and the 29 days before it;
 * "this month" and "this year" run from their first day to today; "last month" is the whole previous month.
 * "all" has no bounds.
 */
export function presetRange(preset: Preset, today: Date): Range {
  const y = today.getFullYear(), m = today.getMonth(), d = today.getDate();
  const to = isoDay(today);
  switch (preset) {
    case '7d': return { from: isoDay(new Date(y, m, d - 6)), to };
    case '30d': return { from: isoDay(new Date(y, m, d - 29)), to };
    case '90d': return { from: isoDay(new Date(y, m, d - 89)), to };
    case 'month': return { from: isoDay(new Date(y, m, 1)), to };
    case 'lastMonth': return { from: isoDay(new Date(y, m - 1, 1)), to: isoDay(new Date(y, m, 0)) };
    case 'year': return { from: isoDay(new Date(y, 0, 1)), to };
    default: return { from: '', to: '' };
  }
}

/** Whether an ISO date lies inside an inclusive range; an empty bound is open. Rows without a date fail a bounded range. */
export function inRange(date: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (!date) return false;
  return (!from || date >= from) && (!to || date <= to);
}
