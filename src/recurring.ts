import { keyOf, plain } from './cells';
import { isSpending, type SummaryMap } from './transactions';
import type { Transaction } from './sheets';

export interface Recurring {
  key: string;
  /** Transactions of the series. */
  ids: string[];
  /** Merchant of the newest occurrence, or its description when there is none. */
  name: string;
  /** Median amount of the occurrences. */
  typical: number;
  lastDate: string;
  lastAmount: number;
  nextDate: string;
  /** Distinct months it was seen in. */
  months: number;
  /** The newest amount differs from the typical one by more than `priceChangeShare`. */
  priceChanged: boolean;
  /** (newest - typical) / typical. */
  change: number;
  monthly: number;
  yearly: number;
}
export interface RecurringReport { items: Recurring[]; monthly: number; yearly: number }

/** Amounts within this share of the median belong to the same charge. */
export const amountTolerance = 0.15;
export const priceChangeShare = 0.1;
/** The newest charge may differ more than the tolerance (a price rise) and still continue the series. */
const latestTolerance = 0.5;
const minMonths = 3;
const dayMs = 86_400_000;

const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / dayMs);
/** Same day of the next month, or the month's last day when it does not exist. */
export function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target.toISOString().slice(0, 10);
}

/** Description reduced to its letters, so "NETFLIX 12/26" and "Netflix 01/27" match. */
export function normalizeName(description: string): string {
  return plain(description).replace(/[^a-z]+/g, ' ').trim();
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Monthly cadence: consecutive gaps of 25 to 35 days, and at most one gap of 50 to 70 days (a missing month). */
function monthly(dates: string[]): boolean {
  let missing = 0;
  for (let i = 1; i < dates.length; i += 1) {
    const gap = dayNumber(dates[i]) - dayNumber(dates[i - 1]);
    if (gap >= 25 && gap <= 35) continue;
    if (gap >= 50 && gap <= 70 && missing === 0) { missing += 1; continue; }
    return false;
  }
  return true;
}

/**
 * Outflows that repeat every month: the same merchant when known, else the same description (and counterparty), amounts within 15% of the median,
 * seen in at least three months with a monthly cadence. Series whose latest charge is more than two months old
 * before `today` are treated as cancelled and left out.
 */
export function detectRecurring(rows: Transaction[], today: Date, summary?: SummaryMap): RecurringReport {
  const groups = new Map<string, Transaction[]>();
  for (const row of rows) {
    // Installments are projected by installments.ts, not detected as subscriptions.
    if (!row.date || row.installment || row.refund || !isSpending(row, summary) || row.amount === 0) continue;
    const name = normalizeName(row.description);
    if (!name) continue;
    const merchant = plain(row.merchant ?? '').trim();
    const key = merchant ? `m|${merchant}` : row.document ? `${keyOf(row.document)}|${name}` : name;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const cutoff = Math.round(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / dayMs) - 62;
  const items: Recurring[] = [];
  for (const [key, members] of groups) {
    const amounts = members.map((row) => Math.abs(row.amount));
    const middle = median(amounts);
    const cluster = members.filter((row) => Math.abs(Math.abs(row.amount) - middle) <= middle * amountTolerance);
    let series = cluster;
    const typical = median(series.map((row) => Math.abs(row.amount)));
    // One charge per month: the first one seen.
    const byMonth = new Map<string, Transaction>();
    for (const row of [...series].sort((a, b) => a.date.localeCompare(b.date))) if (!byMonth.has(row.date.slice(0, 7))) byMonth.set(row.date.slice(0, 7), row);
    series = [...byMonth.values()];
    // Several charges a month (groceries, rides) are habits, not a subscription.
    if (cluster.length > series.length * 1.5) continue;
    if (series.length < minMonths || !monthly(series.map((row) => row.date))) continue;
    // A price rise beyond the tolerance still continues the series when it lands in the next month.
    const late = [...members].sort((a, b) => a.date.localeCompare(b.date)).filter((row) => row.date > series[series.length - 1].date);
    for (const row of late) {
      const previous = series[series.length - 1];
      const gap = dayNumber(row.date) - dayNumber(previous.date);
      if (gap >= 25 && gap <= 35 && row.date.slice(0, 7) !== previous.date.slice(0, 7) && Math.abs(Math.abs(row.amount) - typical) <= typical * latestTolerance) series.push(row);
    }
    const last = series[series.length - 1];
    if (dayNumber(last.date) < cutoff) continue;
    const lastAmount = Math.abs(last.amount);
    const change = typical > 0 ? (lastAmount - typical) / typical : 0;
    items.push({
      key, ids: series.map((row) => row.id), name: last.merchant || last.description, typical, lastDate: last.date, lastAmount, nextDate: addMonths(last.date, 1), months: series.length,
      priceChanged: Math.abs(change) > priceChangeShare, change, monthly: typical, yearly: typical * 12,
    });
  }
  items.sort((a, b) => b.monthly - a.monthly || a.name.localeCompare(b.name));
  return { items, monthly: items.reduce((sum, item) => sum + item.monthly, 0), yearly: items.reduce((sum, item) => sum + item.yearly, 0) };
}
