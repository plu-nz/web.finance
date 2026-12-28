import { inRange, isoDay, type Range } from './period';
import { groups, isIncome, isSpending, spendingOf, type SummaryMap } from './transactions';
import type { Transaction } from './sheets';

/** Pure calculations behind the Overview insights. Nothing here reads the DOM, the locale or the store. */

const cents = (value: number) => Math.round(value * 100) / 100;
const abs = (row: Transaction) => Math.abs(row.amount);

/** Days since 1970-01-01 of an ISO day, in UTC so daylight saving never shifts a range. */
export function dayIndex(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}
export function isoFromIndex(index: number): string { return new Date(index * 86_400_000).toISOString().slice(0, 10); }
/** Number of days in an inclusive range with both bounds. */
export const spanDays = (range: Range) => dayIndex(range.to) - dayIndex(range.from) + 1;
const closed = (range: Range | null): range is Range => !!range && !!range.from && !!range.to && range.from <= range.to;

/** The range `periods` lengths earlier: one period back is the equal-length range right before it. */
export function shiftRange(range: Range, periods: number): Range {
  const length = spanDays(range);
  return { from: isoFromIndex(dayIndex(range.from) - length * periods), to: isoFromIndex(dayIndex(range.to) - length * periods) };
}

export interface Totals { incoming: number; outgoing: number; balance: number; reserve: number; invested: number; reserveCount: number; investedCount: number }
/**
 * Income, spending and the net money moved into the Reserva and Investimento groups (put in minus taken out, so it can be
 * negative). Income and spending follow `conta_no_resumo`; reserve and invested count every row of their group.
 */
export function flowTotals(rows: Transaction[], summary?: SummaryMap): Totals {
  const totals: Totals = { incoming: 0, outgoing: 0, balance: 0, reserve: 0, invested: 0, reserveCount: 0, investedCount: 0 };
  for (const row of rows) {
    if (isIncome(row, summary)) totals.incoming += abs(row);
    else if (isSpending(row, summary)) totals.outgoing += spendingOf(row, summary);
    else if (row.group === 'Reserva') { totals.reserve -= row.amount; totals.reserveCount += 1; }
    else if (row.group === 'Investimento') { totals.invested -= row.amount; totals.investedCount += 1; }
  }
  totals.incoming = cents(totals.incoming); totals.outgoing = cents(totals.outgoing);
  totals.reserve = cents(totals.reserve); totals.invested = cents(totals.invested);
  totals.balance = cents(totals.incoming - totals.outgoing);
  return totals;
}

/** A change against a baseline. `new` means the baseline was zero. */
export type Delta = { kind: 'new' } | { kind: 'change'; pct: number };
/** Null when both sides are zero. A negative baseline compares by its size, so the sign of `pct` is the direction of the change. */
export function delta(current: number, baseline: number): Delta | null {
  if (baseline === 0) return current === 0 ? null : { kind: 'new' };
  return { kind: 'change', pct: (current - baseline) / Math.abs(baseline) };
}

export interface Windows { previous?: Range; history?: Range[] }
/**
 * The equal-length ranges to compare a closed range with: the one right before it, and the three before that. Each is offered
 * only when the data reaches back to its first day, so a short history never produces a misleading baseline.
 */
export function comparisonWindows(range: Range | null, earliest: string): Windows {
  if (!closed(range) || !earliest) return {};
  const previous = shiftRange(range, 1);
  const history = [1, 2, 3].map((n) => shiftRange(range, n));
  return {
    previous: earliest <= previous.from ? previous : undefined,
    history: earliest <= history[2].from ? history : undefined,
  };
}
const earliestDate = (rows: Transaction[]) => rows.reduce((min, row) => row.date && (!min || row.date < min) ? row.date : min, '');
const within = (rows: Transaction[], range: Range) => rows.filter((row) => inRange(row.date, range.from, range.to));

export interface Comparison<T> { previous?: T; average?: T }
const fields: Array<keyof Totals> = ['incoming', 'outgoing', 'balance', 'reserve', 'invested', 'reserveCount', 'investedCount'];
/** Totals of the previous period and the average of the three before it. `all` holds every date, with the other filters applied. */
export function compareTotals(all: Transaction[], range: Range | null, summary?: SummaryMap): Comparison<Totals> {
  const windows = comparisonWindows(range, earliestDate(all));
  const result: Comparison<Totals> = {};
  if (windows.previous) result.previous = flowTotals(within(all, windows.previous), summary);
  if (windows.history) {
    const parts = windows.history.map((window) => flowTotals(within(all, window), summary));
    result.average = Object.fromEntries(fields.map((field) => [field, cents(parts.reduce((sum, part) => sum + part[field], 0) / parts.length)])) as unknown as Totals;
  }
  return result;
}

export interface CategoryRow { category: string; amount: number; share: number; previous: Delta | null; average: Delta | null }
/** Spending per category (an empty name is "uncategorized"), largest first. */
export function spendingByCategory(rows: Transaction[], summary?: SummaryMap): Array<{ category: string; amount: number }> {
  const map = new Map<string, number>();
  for (const row of rows) if (isSpending(row, summary)) map.set(row.category, (map.get(row.category) ?? 0) + spendingOf(row, summary));
  return [...map.entries()].map(([category, amount]) => ({ category, amount: cents(amount) })).sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));
}
/** Spending categories of a period with their share of the total and their change against earlier periods. */
export function categoryBreakdown(all: Transaction[], range: Range | null, summary?: SummaryMap): CategoryRow[] {
  const current = spendingByCategory(range ? within(all, range) : all, summary);
  // Shares are of the positive categories, so a net refund never pushes one above 100%.
  const total = current.reduce((sum, item) => sum + Math.max(0, item.amount), 0);
  const windows = comparisonWindows(range, earliestDate(all));
  const lookup = (window: Range) => new Map(spendingByCategory(within(all, window), summary).map((item) => [item.category, item.amount]));
  const previous = windows.previous ? lookup(windows.previous) : null;
  const history = windows.history?.map(lookup) ?? null;
  return current.map((item) => ({
    ...item,
    share: total ? Math.max(0, item.amount) / total : 0,
    previous: previous ? delta(item.amount, previous.get(item.category) ?? 0) : null,
    average: history ? delta(item.amount, history.reduce((sum, map) => sum + (map.get(item.category) ?? 0), 0) / history.length) : null,
  }));
}

export interface BankRow { bank: string; amount: number; share: number; color?: string; accounts: Array<{ label: string; amount: number }> }
/** Spending per bank (or card), largest first, with the accounts (`contas.apelido`) inside a bank that has more than one. */
export function spendingByBank(rows: Transaction[], summary?: SummaryMap): BankRow[] {
  const map = new Map<string, { amount: number; color?: string; accounts: Map<string, number> }>();
  let total = 0;
  for (const row of rows) {
    if (!isSpending(row, summary)) continue;
    const amount = spendingOf(row, summary);
    const item = map.get(row.account) ?? { amount: 0, color: row.color, accounts: new Map() };
    item.amount += amount;
    item.color ||= row.color;
    const label = row.accountLabel ?? '';
    item.accounts.set(label, (item.accounts.get(label) ?? 0) + amount);
    map.set(row.account, item);
  }
  total = [...map.values()].reduce((sum, item) => sum + Math.max(0, item.amount), 0);
  return [...map.entries()].sort(([, a], [, b]) => b.amount - a.amount).map(([bank, item]) => {
    const accounts = [...item.accounts.entries()].map(([label, amount]) => ({ label, amount: cents(amount) })).sort((a, b) => b.amount - a.amount);
    const detailed = accounts.length > 1 || !!accounts[0]?.label;
    return { bank, amount: cents(item.amount), share: total ? Math.max(0, item.amount) / total : 0, color: item.color, accounts: detailed ? accounts : [] };
  });
}

export interface HeatCell { date: string; amount: number; level: 0 | 1 | 2 | 3 | 4 }
export interface Heatmap {
  range: Range;
  /** Columns are weeks, each with seven slots (the first weekday on top); days outside the range are null. */
  weeks: Array<Array<HeatCell | null>>;
  /** Days whose net is not zero, oldest first; they add up to `total`. */
  days: Array<{ date: string; amount: number }>;
  total: number;
  /** Some purchase or refund falls in the window, even if they cancel out. */
  active: boolean;
  /** The last 12 months were shown because the period is longer than a year or has no end. */
  trimmed: boolean;
}
/** The days the heatmap covers: the period itself up to a year, otherwise the 365 days ending at its end (or today). */
export function heatmapWindow(range: Range, today: string): { range: Range; trimmed: boolean } {
  const to = range.to || today;
  if (range.from && spanDays({ from: range.from, to }) <= 366) return { range: { from: range.from, to }, trimmed: false };
  return { range: { from: isoFromIndex(dayIndex(to) - 364), to }, trimmed: true };
}
const weekday = (index: number) => (index + 4) % 7; // 1970-01-01 was a Thursday; 0 is Sunday.
/**
 * Net daily spending in calendar weeks. A day is its purchases minus its refunds: at zero or below it has no heat (level 0)
 * but keeps its signed value, so the days still add up to the total. Levels 1 to 4 are the quartiles of the positive days.
 */
export function dailyHeatmap(rows: Transaction[], range: Range, today: string, summary?: SummaryMap, weekStart = 1): Heatmap {
  const spending = rows.filter((row) => row.date && isSpending(row, summary));
  // Without an end date the window also reaches rows dated after today, so they are not left out of the total.
  const end = range.to ? today : spending.reduce((max, row) => row.date > max ? row.date : max, today);
  const window = heatmapWindow(range, end);
  const days = new Map<string, number>();
  for (const row of spending) if (inRange(row.date, window.range.from, window.range.to)) days.set(row.date, (days.get(row.date) ?? 0) + spendingOf(row, summary));
  const amounts = [...days.values()].map(cents).filter((amount) => amount > 0).sort((a, b) => a - b);
  const quantile = (q: number) => amounts.length ? amounts[Math.max(0, Math.ceil(q * amounts.length) - 1)] : 0;
  const [q1, q2, q3] = [quantile(.25), quantile(.5), quantile(.75)];
  const level = (amount: number): HeatCell['level'] => amount <= 0 ? 0 : (1 + Number(amount > q1) + Number(amount > q2) + Number(amount > q3)) as HeatCell['level'];
  const first = dayIndex(window.range.from), last = dayIndex(window.range.to);
  const offset = (weekday(first) - weekStart + 7) % 7;
  const weeks: Heatmap['weeks'] = [];
  for (let index = first - offset; index <= last; index += 7) {
    weeks.push(Array.from({ length: 7 }, (_, row) => {
      const at = index + row;
      if (at < first || at > last) return null;
      const date = isoFromIndex(at), amount = cents(days.get(date) ?? 0);
      return { date, amount, level: level(amount) };
    }));
  }
  const listed = [...days.entries()].map(([date, amount]) => ({ date, amount: cents(amount) })).filter((day) => day.amount !== 0).sort((a, b) => a.date.localeCompare(b.date));
  return { range: window.range, weeks, days: listed, total: cents(listed.reduce((sum, day) => sum + day.amount, 0)), active: days.size > 0, trimmed: window.trimmed };
}
/** Arrow keys move one day or one week; Home and End jump to the first and last day. Returns the same spot when blocked. */
export function moveHeat(weeks: Heatmap['weeks'], spot: { col: number; row: number }, key: string): { col: number; row: number } {
  const valid = (col: number, row: number) => !!weeks[col]?.[row];
  const cells = weeks.flatMap((week, col) => week.map((cell, row) => cell ? { col, row } : null)).filter((item): item is { col: number; row: number } => !!item);
  const step = (dc: number, dr: number) => valid(spot.col + dc, spot.row + dr) ? { col: spot.col + dc, row: spot.row + dr } : spot;
  switch (key) {
    case 'ArrowLeft': return step(-1, 0);
    case 'ArrowRight': return step(1, 0);
    case 'ArrowUp': return step(0, -1);
    case 'ArrowDown': return step(0, 1);
    case 'Home': return cells[0] ?? spot;
    case 'End': return cells[cells.length - 1] ?? spot;
    default: return spot;
  }
}

/** A readable name from a bank statement description: reference numbers and a trailing "2/6" go, shouting becomes title case. */
export function cleanDescription(text: string): string {
  let name = text.replace(/\b\d{5,}\b/g, ' ').replace(/\s*\(?\b\d{1,2}\/\d{1,2}\b\)?\s*$/, '').replace(/\s+/g, ' ').replace(/^[\s\-–*:]+|[\s\-–*:]+$/g, '');
  if (name && name === name.toUpperCase() && name !== name.toLowerCase()) name = name.toLowerCase().replace(/(^|[\s/*-])(\p{L})/gu, (_, lead: string, letter: string) => lead + letter.toUpperCase());
  return name.length > 48 ? `${name.slice(0, 47)}…` : name;
}
/** The merchant, else the company or person the document matched in `empresas` or `pessoas`, else the cleaned description. */
export const counterpartyName = (row: Transaction) => row.merchant || row.counterparty || cleanDescription(row.description);

export interface RankRow { name: string; amount: number; share: number; count: number }
export interface Ranking {
  rows: RankRow[];
  /** What the recipients beyond `limit` received. */
  others: number;
  /** Zero or negative: the recipients whose refunds cancel or exceed their purchases. */
  credits: number;
  /** `rows`, `others` and `credits` together: all spending. */
  total: number;
}
/**
 * The `limit` recipients of the most net spending (purchases minus refunds). A recipient at zero or below is not ranked;
 * its value stays in `credits`, so the parts still add up to the total. Shares are of the positive recipients.
 */
export function topCounterparties(rows: Transaction[], summary?: SummaryMap, limit = 10): Ranking {
  const map = new Map<string, { name: string; amount: number; count: number }>();
  for (const row of rows) {
    if (!isSpending(row, summary)) continue;
    const name = counterpartyName(row), key = name.toLowerCase();
    const item = map.get(key) ?? { name, amount: 0, count: 0 };
    item.amount += spendingOf(row, summary);
    if (!row.refund) item.count += 1;
    map.set(key, item);
  }
  const all = [...map.values()].map((item) => ({ ...item, amount: cents(item.amount) })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  const sum = (items: typeof all) => cents(items.reduce((total, item) => total + item.amount, 0));
  const positive = all.filter((item) => item.amount > 0);
  const spent = sum(positive);
  return {
    rows: positive.slice(0, limit).map((item) => ({ ...item, share: item.amount / spent })),
    others: sum(positive.slice(limit)),
    credits: sum(all.filter((item) => item.amount <= 0)),
    total: sum(all),
  };
}

export type FlowKind = 'income' | 'incomeOther' | 'reserveOut' | 'investedOut' | 'refunds' | 'deficit' | 'pool' | 'group' | 'reserve' | 'invested' | 'left' | 'category' | 'categoryOther';
export interface FlowNode { id: string; kind: FlowKind; col: 0 | 1 | 2 | 3; value: number; name: string }
export interface FlowLink { source: string; target: string; value: number }
export interface Flow { nodes: FlowNode[]; links: FlowLink[] }
const spendGroups = groups.filter((group) => group.value === 'Gasto' || group.value === 'Compra no cartão').map((group) => group.value);

/**
 * The flow of money: income categories and any withdrawals flow into one pool, the pool splits into spending groups,
 * savings, investments and what is left, and the spending groups split into their top categories. A shortfall appears as a
 * "deficit" source so every node balances. Returns null when there is nothing to show.
 *
 * Spending is netted per group and category. A pair that refunds leave at zero or below is not drawn, because a link cannot be
 * negative; what was refunded beyond the purchases enters the pool as "refunds". So the spending groups minus refunds is
 * always the spending total.
 */
export function buildFlow(rows: Transaction[], summary?: SummaryMap, incomeTop = 4, categoryTop = 6): Flow | null {
  const totals = flowTotals(rows, summary);
  const income = new Map<string, number>();
  const spend = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (isIncome(row, summary)) income.set(row.category, (income.get(row.category) ?? 0) + abs(row));
    else if (isSpending(row, summary)) {
      const byCategory = spend.get(row.group) ?? new Map<string, number>();
      byCategory.set(row.category, (byCategory.get(row.category) ?? 0) + spendingOf(row, summary));
      spend.set(row.group, byCategory);
    }
  }
  let refunds = 0;
  for (const byCategory of spend.values()) {
    for (const [category, value] of byCategory) {
      const net = cents(value);
      if (net > 0) byCategory.set(category, net);
      else { refunds -= net; byCategory.delete(category); }
    }
  }
  const nodes: FlowNode[] = [], links: FlowLink[] = [];
  const add = (id: string, kind: FlowKind, col: FlowNode['col'], name = '') => { nodes.push({ id, kind, col, value: 0, name }); };
  const link = (source: string, target: string, value: number) => { if (value > 0) links.push({ source, target, value: cents(value) }); };

  const incomeList = [...income.entries()].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const shown = incomeList.slice(0, incomeTop), rest = incomeList.slice(incomeTop).reduce((sum, [, value]) => sum + value, 0);
  shown.forEach(([category, value], index) => { add(`in:${index}`, 'income', 0, category); link(`in:${index}`, 'pool', value); });
  if (rest > 0) { add('in:other', 'incomeOther', 0); link('in:other', 'pool', rest); }
  if (totals.reserve < 0) { add('reserveOut', 'reserveOut', 0); link('reserveOut', 'pool', -totals.reserve); }
  if (totals.invested < 0) { add('investedOut', 'investedOut', 0); link('investedOut', 'pool', -totals.invested); }

  if (cents(refunds) > 0) { add('refunds', 'refunds', 0); link('refunds', 'pool', refunds); }

  const present = spendGroups.map((group): [string, number] => [group, [...(spend.get(group)?.values() ?? [])].reduce((sum, value) => sum + value, 0)]).filter(([, value]) => value > 0);
  const overall = new Map<string, number>();
  for (const byCategory of spend.values()) for (const [category, value] of byCategory) overall.set(category, (overall.get(category) ?? 0) + value);
  const top = [...overall.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, categoryTop).map(([category]) => category);
  for (const [group, value] of present) link('pool', `group:${group}`, value);
  if (totals.reserve > 0) link('pool', 'reserve', totals.reserve);
  if (totals.invested > 0) link('pool', 'invested', totals.invested);

  const sources = links.reduce((sum, item) => sum + (item.target === 'pool' ? item.value : 0), 0);
  const uses = links.reduce((sum, item) => sum + (item.source === 'pool' ? item.value : 0), 0);
  const gap = cents(sources - uses);
  if (gap < 0) { add('deficit', 'deficit', 0); link('deficit', 'pool', -gap); }
  if (gap > 0) link('pool', 'left', gap);
  if (!links.length) return null;

  add('pool', 'pool', 1);
  for (const [group] of present) add(`group:${group}`, 'group', 2, group);
  if (totals.reserve > 0) add('reserve', 'reserve', 2);
  if (totals.invested > 0) add('invested', 'invested', 2);
  if (gap > 0) add('left', 'left', 2);
  top.forEach((category, index) => {
    if (!present.some(([group]) => spend.get(group)?.has(category))) return;
    add(`cat:${index}`, 'category', 3, category);
  });
  let others = false;
  for (const [group] of present) {
    let other = 0;
    for (const [category, value] of spend.get(group) ?? []) {
      const index = top.indexOf(category);
      if (index >= 0) link(`group:${group}`, `cat:${index}`, value); else other += value;
    }
    if (other > 0) { others = true; link(`group:${group}`, 'cat:other', other); }
  }
  if (others) add('cat:other', 'categoryOther', 3);

  const merged = new Map<string, FlowLink>();
  for (const item of links) {
    const key = `${item.source}>${item.target}`, found = merged.get(key);
    if (found) found.value = cents(found.value + item.value); else merged.set(key, { ...item });
  }
  const finalLinks = [...merged.values()];
  const order = new Map(nodes.map((node, index) => [node.id, index]));
  for (const node of nodes) {
    const incoming = finalLinks.filter((item) => item.target === node.id).reduce((sum, item) => sum + item.value, 0);
    const outgoing = finalLinks.filter((item) => item.source === node.id).reduce((sum, item) => sum + item.value, 0);
    node.value = cents(Math.max(incoming, outgoing));
  }
  finalLinks.sort((a, b) => (order.get(a.source)! - order.get(b.source)!) || (order.get(a.target)! - order.get(b.target)!));
  return { nodes, links: finalLinks };
}

export interface FlowStep { node: FlowNode; value: number; share: number; children: FlowStep[] }
/**
 * The same flow read top to bottom: what came in, the pool, and where it went with each spending group's categories.
 * Shares are of the pool. Each list runs largest first, with what was left over at the end.
 */
export function flowSteps(flow: Flow): { pool: FlowNode; sources: FlowStep[]; uses: FlowStep[] } {
  const byId = new Map(flow.nodes.map((node) => [node.id, node]));
  const pool = byId.get('pool')!;
  const rank = (step: FlowStep) => step.node.kind === 'left' ? 1 : 0;
  const steps = (links: FlowLink[], end: 'source' | 'target'): FlowStep[] => links
    .map((item) => ({
      node: byId.get(item[end])!, value: item.value, share: item.value / pool.value,
      children: end === 'target' ? steps(flow.links.filter((next) => next.source === item.target), 'target') : [],
    }))
    .sort((a, b) => rank(a) - rank(b) || b.value - a.value);
  return {
    pool,
    sources: steps(flow.links.filter((item) => item.target === pool.id), 'source'),
    uses: steps(flow.links.filter((item) => item.source === pool.id), 'target'),
  };
}

export interface LaidNode extends FlowNode { x: number; y: number; height: number }
export interface LaidLink extends FlowLink { path: string; width: number }
/** Positions a flow in a `width` by `height` box: one column per used level, nodes centered in their column, ribbons as curves. */
export function layoutFlow(flow: Flow, width: number, height: number, nodeWidth = 10, gap = 10): { nodes: LaidNode[]; links: LaidLink[] } {
  const levels = [...new Set(flow.nodes.map((node) => node.col))].sort();
  const columns = levels.map((level) => flow.nodes.filter((node) => node.col === level));
  const scale = Math.min(...columns.map((column) => (height - (column.length - 1) * gap) / Math.max(1e-9, column.reduce((sum, node) => sum + node.value, 0))));
  const step = levels.length > 1 ? (width - nodeWidth) / (levels.length - 1) : 0;
  const laid = new Map<string, LaidNode>();
  columns.forEach((column, index) => {
    const used = column.reduce((sum, node) => sum + Math.max(2, node.value * scale), 0) + (column.length - 1) * gap;
    let y = Math.max(0, (height - used) / 2);
    for (const node of column) {
      const nodeHeight = Math.max(2, node.value * scale);
      laid.set(node.id, { ...node, x: index * step, y, height: nodeHeight });
      y += nodeHeight + gap;
    }
  });
  const outOffset = new Map<string, number>(), inOffset = new Map<string, number>();
  const sorted = (key: 'source' | 'target') => [...flow.links].sort((a, b) => laid.get(a[key === 'source' ? 'target' : 'source'])!.y - laid.get(b[key === 'source' ? 'target' : 'source'])!.y);
  const slots = new Map<FlowLink, { y0: number; y1: number; w: number }>();
  for (const item of sorted('source')) {
    const w = item.value * scale, from = laid.get(item.source)!;
    const offset = outOffset.get(item.source) ?? 0; outOffset.set(item.source, offset + w);
    slots.set(item, { y0: from.y + offset + w / 2, y1: 0, w });
  }
  for (const item of sorted('target')) {
    const to = laid.get(item.target)!, offset = inOffset.get(item.target) ?? 0;
    inOffset.set(item.target, offset + item.value * scale);
    slots.get(item)!.y1 = to.y + offset + (item.value * scale) / 2;
  }
  const links = flow.links.map((item): LaidLink => {
    const slot = slots.get(item)!, from = laid.get(item.source)!, to = laid.get(item.target)!;
    const x0 = from.x + nodeWidth, x1 = to.x, mid = (x0 + x1) / 2;
    const round = (value: number) => Math.round(value * 10) / 10;
    return { ...item, width: Math.max(1, slot.w), path: `M${round(x0)} ${round(slot.y0)}C${round(mid)} ${round(slot.y0)} ${round(mid)} ${round(slot.y1)} ${round(x1)} ${round(slot.y1)}` };
  });
  return { nodes: [...laid.values()], links };
}

/** `YYYY-MM-DD` of today, for callers that need a stable "now". */
export const todayIso = () => isoDay(new Date());
