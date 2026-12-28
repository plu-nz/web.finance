import type { Delta } from './insights';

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

/**
 * Amounts carry no + or −: color tells the direction. These are the plain-text forms, for labels and for the figures color
 * alone cannot explain. Cents decide the direction, so float noise around zero never reads as negative.
 */
const below = (value: number) => Math.round(value * 100) < 0;
/** Spending; refunds larger than the purchases are named by `refunds` instead of a minus. */
export function spentText(value: number, number: (value: number) => string, refunds: string): string {
  return below(value) ? `${refunds} ${number(-value)}` : number(Math.abs(value));
}
/** Money kept (savings, investments): one color serves both directions, so a withdrawal keeps its minus. */
export function keptText(value: number, number: (value: number) => string): string {
  return below(value) ? `−\u00a0${number(-value)}` : number(Math.abs(value));
}
