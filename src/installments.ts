import { plain } from './cells';
import { isSpending, spendingOf, type SummaryMap } from './transactions';
import type { Transaction } from './sheets';
import { addMonths } from './recurring';

export interface Purchase {
  description: string;
  /** Card label: the account nickname or bank, with the card's last digits when known. */
  card: string;
  /** Last installment seen. */
  number: number;
  total: number;
  remaining: number;
  amount: number;
  lastDate: string;
  /** Month of the next installment, `YYYY-MM`. */
  nextMonth: string;
}
export interface FutureMonth { month: string; total: number; cards: Array<{ card: string; total: number; due?: string }> }
export interface InstallmentReport { purchases: Purchase[]; months: FutureMonth[]; remaining: number }

const stem = (description: string) => plain(description).replace(/[^a-z]+/g, ' ').trim();
/** Label of the card a row was charged to. */
export function cardLabel(row: Transaction): string {
  const base = row.accountLabel || row.account || '—';
  return row.cardFinal ? `${base} ${row.cardFinal}` : base;
}

/**
 * Installment purchases still being paid, and what they add to each coming month, plus the card bills already open. Rows of one purchase share a
 * description, installment count and card, and have consecutive installment numbers; only the newest one counts, so
 * a purchase is never added twice. When the newest row has a bill due date, the projection follows the due dates. The current month is included (its installment may not be in the sheet yet);
 * months already past are not projected.
 */
export function projectInstallments(rows: Transaction[], today: Date, summary?: SummaryMap): InstallmentReport {
  const groups = new Map<string, Transaction[]>();
  for (const row of rows) {
    if (!row.installment || !row.date || row.refund || !isSpending(row, summary)) continue;
    const key = [stem(row.description), row.installment.total, row.accountId || row.account, row.cardFinal ?? ''].join('|');
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const current = `${String(today.getFullYear()).padStart(4, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const purchases: Purchase[] = [];
  const todayIso = `${current}-${String(today.getDate()).padStart(2, '0')}`;
  const perMonth = new Map<string, Map<string, { total: number; due?: string }>>();
  function bucket(month: string, card: string, amount: number, due?: string) {
    const cards = perMonth.get(month) ?? new Map<string, { total: number; due?: string }>();
    const entry = cards.get(card) ?? { total: 0 };
    entry.total += amount;
    if (due && (!entry.due || due < entry.due)) entry.due = due;
    cards.set(card, entry);
    perMonth.set(month, cards);
  }
  // Open card bills: every card purchase whose bill is due today or later, an installment's current parcela included.
  // That parcela is counted here once; the projection below starts at the next one.
  for (const row of rows) {
    if (row.billDue && row.billDue >= todayIso && isSpending(row, summary)) bucket(row.billDue.slice(0, 7), cardLabel(row), spendingOf(row, summary), row.billDue);
  }
  for (const members of groups.values()) {
    // Split into chains of consecutive installment numbers, so two identical purchases are not merged.
    const chains: Transaction[][] = [];
    for (const row of [...members].sort((a, b) => a.date.localeCompare(b.date) || a.installment!.number - b.installment!.number)) {
      const chain = chains.find((candidate) => candidate[candidate.length - 1].installment!.number === row.installment!.number - 1);
      if (chain) chain.push(row); else chains.push([row]);
    }
    for (const chain of chains) {
      const last = chain[chain.length - 1];
      const { number, total } = last.installment!;
      const amount = Math.abs(last.amount);
      const card = cardLabel(last);
      let nextMonth = '';
      for (let step = 1; step <= total - number; step += 1) {
        // The bill due date moves one month per installment; without it, the purchase month does.
        const due = last.billDue ? addMonths(last.billDue, step) : undefined;
        const month = (due ?? addMonths(`${last.date.slice(0, 7)}-01`, step)).slice(0, 7);
        if (month < current) continue;
        nextMonth ||= month;
        bucket(month, card, amount, due);
      }
      if (nextMonth) purchases.push({ description: last.description, card, number, total, remaining: total - number, amount, lastDate: last.date, nextMonth });
    }
  }
  purchases.sort((a, b) => a.nextMonth.localeCompare(b.nextMonth) || b.amount - a.amount || a.description.localeCompare(b.description));
  const months = [...perMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, cards]) => ({
    month,
    total: [...cards.values()].reduce((sum, value) => sum + value.total, 0),
    cards: [...cards.entries()].map(([card, entry]) => ({ card, total: entry.total, ...(entry.due ? { due: entry.due } : {}) })).sort((a, b) => b.total - a.total),
  }));
  return { purchases, months, remaining: purchases.reduce((sum, item) => sum + item.remaining * item.amount, 0) };
}
