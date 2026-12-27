import { plain } from './cells';
import type { Catalog, Classification } from './classify';
import type { Transaction } from './sheets';

/**
 * Card accounts (`contas.tipo` = `cartão`): spending counts by purchase, so bill payments stay out of the totals and
 * refunds are deducted. Only the workbook layout uses this. An explicit `ajustes` row (category or group) always wins.
 */

export const billCategory = 'Fatura de cartão';
const transferGroup = 'Entre contas';
const transferCategory = 'Entre minhas contas';
const spendingGroups = ['Gasto', 'Compra no cartão'];
/** A payment made matches a payment received at most this many days apart. */
const matchDays = 5;
/** A payment made is covered when its connection has card purchases this many days before it. */
const coverageDays = 62;

export interface CardEntry {
  item: Transaction;
  inflow: boolean;
  /** The row belongs to a card account. */
  card: boolean;
  /** `contas.connection_id`, empty when unknown. */
  connection: string;
  /** What the rules say, before any adjustment. */
  base: Classification;
  /** What the rules say for the same row read as an outflow: used by a refund without a matching purchase. */
  asOutflow: () => Classification;
}

const receivedPayment = /^(pagamento on ?line|pagto debito automatico|pagamento (de |da )?fatura|debito automatico total|pagamento recebido)/;
/** Never "cartão de crédito" alone: company names can contain it. */
const madePayment = [
  /^pagamento efetuado\s*-\s*(pagamento\s+)?(de |da )?fatura\b/,
  /^pagamento (de |da )?fatura\b/,
  /^pagamento (do )?cartao de credito\b/,
  /^debito automatico (de |da )?fatura (do |de )?cartao\b/,
];
const reward = /cash ?back|\bpontos\b|\bpoints\b|\brewards?\b/;

const day = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
const cents = (amount: number) => Math.round(Math.abs(amount) * 100);
/** Merchant or description reduced to letters, without a leading "estorno de". */
const nameOf = (row: Transaction) => plain(row.merchant || row.description).replace(/^estorno( de| da| do)?\b/, '').replace(/[^a-z]+/g, ' ').trim();
const adjusted = (row: Transaction) => !!(row.adjustment?.category || row.adjustment?.group);

const isReceived = ({ item, card, inflow }: CardEntry) => {
  if (!card || !inflow) return false;
  const type = item.type.toUpperCase();
  return type === 'PAGAMENTO_FATURA' || (type === 'PAGAMENTO' && receivedPayment.test(plain(item.description)));
};
const isMade = ({ item, card, inflow, base }: CardEntry) => !card && !inflow
  && (item.type.toUpperCase() === 'PAGAMENTO_FATURA' || plain(base.category) === plain(billCategory)
    || madePayment.some((pattern) => pattern.test(plain(item.description))));
/** Other card inflows that the rules left as the fallback, as income, or in a spending group (a rule by MCC or merchant also matches the refund). */
const isCredit = (entry: CardEntry) => entry.card && entry.inflow && !isReceived(entry)
  && (entry.base.source.kind === 'fallback' || entry.base.group === 'Entrada' || spendingGroups.includes(entry.base.group));

/** Ids of payments made that pair with a received payment: same amount, closest dates first, one to one. */
function matchPayments(made: CardEntry[], received: CardEntry[]): Set<string> {
  const pairs = made.flatMap((payment) => received
    .filter((other) => cents(other.item.amount) === cents(payment.item.amount))
    .map((other) => ({ payment, other, distance: Math.abs(day(payment.item.date) - day(other.item.date)) })))
    .filter((pair) => pair.distance <= matchDays)
    .sort((a, b) => a.distance - b.distance || a.payment.item.date.localeCompare(b.payment.item.date));
  const paid = new Set<string>(), used = new Set<CardEntry>();
  for (const { payment, other } of pairs) {
    if (paid.has(payment.item.id) || used.has(other)) continue;
    paid.add(payment.item.id); used.add(other);
  }
  return paid;
}

/** A category set by Finance itself replaces what the rules said, so the rule's nature goes with it. */
function set(item: Transaction, category: string, group: string, kind: 'billPayment' | 'billUncovered' | 'cardCredit') {
  item.category = category; item.group = group; item.review = false; item.source = { kind, detail: '' };
  delete item.ruleNature;
}

/** Bill payments and cashback, in place. Refunds are handled by {@link applyRefunds} once natures are known. */
export function applyCardPayments(entries: CardEntry[], catalog: Catalog): void {
  const made = entries.filter(isMade), received = entries.filter(isReceived);
  const paid = matchPayments(made, received);
  const purchases = entries.filter((entry) => entry.card && !entry.inflow);
  const covered = (payment: CardEntry) => paid.has(payment.item.id) || (!!payment.connection && purchases.some((purchase) => {
    const gap = day(payment.item.date) - day(purchase.item.date);
    return purchase.connection === payment.connection && gap > 0 && gap <= coverageDays;
  }));
  for (const entry of received) if (!adjusted(entry.item)) set(entry.item, billCategory, transferGroup, 'billPayment');
  for (const entry of made) {
    const item = entry.item;
    if (adjusted(item)) continue;
    if (covered(entry)) set(item, billCategory, transferGroup, 'billPayment');
    // Its purchases are not in the workbook, so dropping it would hide real spending.
    else if (entry.base.source.kind === 'fallback') set(item, billCategory, 'Gasto', 'billUncovered');
    else if (plain(item.category) === plain(billCategory) && !spendingGroups.includes(item.group)) item.group = 'Gasto';
  }
  const own = catalog.categories.find((name) => plain(name) === plain(transferCategory));
  for (const entry of entries) {
    if (isCredit(entry) && !adjusted(entry.item) && reward.test(plain(`${entry.item.description} ${entry.item.type}`))) {
      set(entry.item, own ?? entry.item.category, transferGroup, 'cardCredit');
    }
  }
}

/**
 * Refunds, in place: a card credit that is not cashback or points counts as negative spending on its own date. It
 * copies category, group and nature from the latest purchase of the same amount on the same card (same merchant first,
 * each purchase once). Without one it is classified as if it were an outflow. Installments are never matched.
 */
export function applyRefunds(entries: CardEntry[]): void {
  const refunds = entries.filter((entry) => isCredit(entry) && !reward.test(plain(`${entry.item.description} ${entry.item.type}`)))
    .sort((a, b) => a.item.date.localeCompare(b.item.date));
  const purchases = entries.filter((entry) => entry.card && !entry.inflow && !entry.item.installment);
  const used = new Set<CardEntry>();
  for (const refund of refunds) {
    const item = refund.item;
    const name = nameOf(item);
    const [match] = purchases
      .filter((purchase) => !used.has(purchase) && purchase.item.accountId === item.accountId && purchase.item.date <= item.date && cents(purchase.item.amount) === cents(item.amount))
      .sort((a, b) => Number(nameOf(b.item) === name) - Number(nameOf(a.item) === name) || b.item.date.localeCompare(a.item.date));
    if (match) used.add(match);
    if (!adjusted(item)) {
      const from = match ? match.item : refund.asOutflow();
      item.category = from.category; item.group = from.group;
      item.review = from.source?.kind === 'fallback';
      item.source = { kind: 'refund', detail: '' };
      delete item.ruleNature;
      const ruleNature = match ? match.item.ruleNature : (from as Classification).ruleNature;
      if (ruleNature) item.ruleNature = ruleNature;
    }
    if (match) {
      const nature = item.adjustment?.nature;
      delete item.nature; delete item.autoNature; delete item.natureExplicit;
      if (match.item.autoNature) item.autoNature = match.item.autoNature;
      if (nature ?? match.item.nature) item.nature = nature ?? match.item.nature;
      if (nature || match.item.natureExplicit) item.natureExplicit = true;
      item.natureFromPurchase = true;
    }
    if (spendingGroups.includes(item.group)) item.refund = true;
  }
}
