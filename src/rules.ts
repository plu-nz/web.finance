import { cellText, keyOf, normalizeNumeric, plain } from './cells';
import type { Tabs } from './classify';
import { natureCells, natureHeader, type SpendingNature } from './nature';
import type { Transaction } from './sheets';

/** What a rule created from a correction matches on: the description or the counterparty document. */
export type RuleField = 'descricao' | 'documento_contraparte' | 'estabelecimento';
export interface RuleChoice { field: RuleField; value: string }

/** Lowercase, trimmed key the rule engine compares with `igual`, so equal keys mean the same rule outcome. */
export const descriptionKey = (text: string) => keyOf(text);

const requiredHeaders = ['prioridade', 'campo', 'operador', 'valor', 'categoria', 'grupo', 'tipo', 'ativa', 'obs'];

/** True when `regras` exists with its A:I header, so a row can be appended safely. */
export function canCreateRules(tabs: Tabs | null | undefined): boolean {
  const header = (tabs?.regras?.[0] ?? []).map(plain);
  return requiredHeaders.every((name, index) => header[index] === name);
}

/**
 * Priority for a new rule: right after the highest priority below the fallback `(qualquer)` row, and
 * strictly below the fallback (a midpoint, so decimals such as 98.5 appear when the whole numbers run out).
 * Without a fallback row it is the highest priority plus one.
 */
export function nextRulePriority(regras: unknown[][] | undefined): number {
  const rows = regras ?? [];
  const header = (rows[0] ?? []).map(plain);
  const iPriority = header.indexOf('prioridade'), iField = header.indexOf('campo');
  let fallback: number | null = null;
  const priorities: number[] = [];
  for (const row of rows.slice(1)) {
    const text = cellText(row[iPriority]);
    const priority = Number(text);
    if (text === '' || !Number.isFinite(priority)) continue;
    if (plain(row[iField]) === '(qualquer)') { if (fallback === null || priority < fallback) fallback = priority; continue; }
    priorities.push(priority);
  }
  const below = priorities.filter((priority) => fallback === null || priority < fallback);
  const highest = below.length ? Math.max(...below) : 0;
  const candidate = highest + 1;
  if (fallback === null) return candidate;
  return candidate < fallback ? candidate : (highest + fallback) / 2;
}

/** The `regras` row, in A:I order, plus `natureza` at `natureAt` when a nature is given. Documents are written as plain digits so the engine's normalization matches. */
export function buildRuleRow(priority: number, choice: RuleChoice, category: string, group: string, today: string, nature?: SpendingNature, natureAt = -1): string[] {
  // Documents keep their leading zeros (CPF 11 digits, CNPJ 14); the engine ignores them when comparing.
  const digits = choice.value.replace(/\D/g, '');
  const value = choice.field === 'documento_contraparte' && normalizeNumeric(choice.value) !== null ? digits : choice.value.trim();
  const row = [String(priority), choice.field, 'igual', value, category, group, 'Finance', 'sim', `criada pelo Finance em ${today}`];
  if (nature && natureAt >= row.length) {
    while (row.length < natureAt) row.push('');
    row.push(natureCells[nature]);
  }
  return row;
}

/** Local date as YYYY-MM-DD. */
export function isoDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Match options a transaction offers: its description, and its counterparty document when it has one. */
export function ruleChoices(row: Transaction): RuleChoice[] {
  const choices: RuleChoice[] = [];
  if (row.description.trim()) choices.push({ field: 'descricao', value: row.description.trim() });
  if (row.merchant?.trim()) choices.push({ field: 'estabelecimento', value: row.merchant.trim() });
  if (row.document?.trim()) choices.push({ field: 'documento_contraparte', value: row.document.trim() });
  return choices;
}

/** The rule choice shared by every row, or null: used by batch classification. */
export function sharedRuleChoice(rows: Transaction[]): RuleChoice | null {
  const [first] = rows;
  if (!first?.description.trim()) return null;
  const key = descriptionKey(first.description);
  return rows.every((row) => descriptionKey(row.description) === key) ? { field: 'descricao', value: first.description.trim() } : null;
}

/** Adds a row to a copy of `regras`, so the whole workbook can be classified again without reading it. */
export function withRule(tabs: Tabs, row: string[]): Tabs {
  return { ...tabs, regras: [...(tabs.regras ?? []), row] };
}
/** A copy of the tabs whose `ajustes` or `regras` header has `natureza` at `index`, as the sheet now does. */
export function withNatureHeader(tabs: Tabs, name: 'ajustes' | 'regras', index: number): Tabs {
  const rows = tabs[name]?.length ? tabs[name]! : [name === 'ajustes' ? ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'] : []];
  const header = [...rows[0]];
  while (header.length < index) header.push('');
  header[index] = natureHeader;
  return { ...tabs, [name]: [header, ...rows.slice(1)] };
}
/** Adds adjustment rows to a copy of `ajustes`, creating its header when the tab did not exist. */
export function withAdjustments(tabs: Tabs, rows: string[][]): Tabs {
  const existing = tabs.ajustes?.length ? tabs.ajustes : [['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em']];
  return { ...tabs, ajustes: [...existing, ...rows] };
}

/** Locale key of the label for a match field. */
export const matchKey = (field: RuleField) => field === 'descricao' ? 'matchDescription' as const : field === 'estabelecimento' ? 'matchMerchant' as const : 'matchDocument' as const;
