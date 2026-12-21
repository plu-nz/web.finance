import type { Delta } from './insights';

/** Replaces `{name}` placeholders in localized text. Unknown placeholders stay as they are. */
export function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}
export function formatPercent(locale: string, value: number, digits = 1): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits }).format(value);
}
export type DeltaView = { arrow: '↑' | '↓' | '='; tone: 'up' | 'down' | 'flat' | 'new'; text: string };
/** Arrow and text for a change; a change under 0.5% reads as no change and a zero baseline as "new". */
export function describeDelta(value: Delta, locale: string, labels: { fresh: string }): DeltaView {
  if (value.kind === 'new') return { arrow: '↑', tone: 'new', text: labels.fresh };
  const pct = value.pct;
  if (Math.abs(pct) < 0.005) return { arrow: '=', tone: 'flat', text: formatPercent(locale, 0, 0) };
  return { arrow: pct > 0 ? '↑' : '↓', tone: pct > 0 ? 'up' : 'down', text: formatPercent(locale, Math.abs(pct), Math.abs(pct) < 0.1 ? 1 : 0) };
}
