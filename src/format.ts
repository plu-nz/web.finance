/** Locale-aware formatters. They take the locale so callers stay reactive and the functions stay pure. */
export function formatNumber(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}
export function formatCount(locale: string, value: number): string {
  return new Intl.NumberFormat(locale).format(value);
}
/** `dd/mm/yyyy` in every language, read in UTC so the day never shifts. */
export function formatDate(value: string): string {
  if (!value) return '—';
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toISOString().slice(0, 10).split('-').reverse().join('/');
}
export function formatMonth(locale: string, value: string): string {
  const parsed = new Date(`${value}-01T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(parsed);
}
export function formatTime(locale: string, value: Date): string {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(value);
}
export function formatDay(locale: string, value: string): string {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' }).format(parsed);
}
/** Full month and year, such as "March 2026", for accessible names. */
export function formatMonthLong(locale: string, value: string): string {
  const parsed = new Date(`${value}-01T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parsed);
}
