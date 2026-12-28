import { cellText, isNo, isYes, keyOf, normalizeNumeric, plain, sameValue, table } from './cells';

/** Group and category lists from the `categorias` tab, used for suggestions and totals. */
export interface Catalog {
  /** Category names in `ordem`. Empty when the workbook has no `categorias` tab. */
  categories: string[];
  /** Distinct groups in order of first appearance. */
  groups: string[];
  /** Lowercase category name to `conta_no_resumo`. */
  summary: ReadonlyMap<string, boolean>;
  /** Lowercase category name to `grupo`. */
  groupOf: ReadonlyMap<string, string>;
}
export const emptyCatalog: Catalog = { categories: [], groups: [], summary: new Map(), groupOf: new Map() };

interface CategoryInfo { name: string; group: string }
interface Rule { priority: number; test: (tx: Tx) => boolean; category: string; group: string; detail: string }
interface Fallback { category: string; group: string; detail: string }
/** Where a classification came from. `detail` is workbook data (not localized): a rule summary, CNAE, person name or adjustment note. */
export type SourceKind = 'adjustment' | 'rule' | 'cnae' | 'person' | 'fallback' | 'legacy' | 'billPayment' | 'billUncovered' | 'cardCredit' | 'refund';
export interface ClassSource { kind: SourceKind; detail: string }
export interface Classification { category: string; group: string; source: ClassSource }
interface Adjustment { category: string; group: string; reason: string; date: string }
/** A `transacoes` row keyed by lowercase header name. */
export type Tx = Record<string, unknown>;

export interface Classifier {
  catalog: Catalog;
  adjustments: ReadonlyMap<string, { category: string; group: string }>;
  classify(tx: Tx): { category: string; group: string };
  /** Like `classify`, plus why the category was chosen. */
  classifyWithSource(tx: Tx): Classification;
  /** What the rules say, ignoring `ajustes`. */
  automatic(tx: Tx): Classification;
  /** Priority of the `(qualquer)` fallback row, or null when `regras` has none. */
  fallbackPriority: number | null;
}
export type Tabs = Record<string, unknown[][] | undefined>;

const reserveGroup = 'reserva';

/** Splits "A / B" into [A, B]; text without a spaced slash is returned whole for both directions. */
function pick(value: string, inflow: boolean): string {
  const parts = value.split(/\s+\/\s+/);
  return (parts.length >= 2 ? parts[inflow ? 1 : 0] : value).trim();
}

export function isInflow(tx: Tx): boolean {
  const direction = cellText(tx.sentido).toUpperCase();
  if (direction === 'INFLOW') return true;
  if (direction === 'OUTFLOW') return false;
  return Number(tx.valor) > 0;
}

function parseCategories(rows: unknown[][]): { list: CategoryInfo[]; catalog: Catalog } {
  const entries = table(rows, true).map((row, index) => ({
    name: cellText(row.categoria), group: cellText(row.grupo), counts: !isNo(row.conta_no_resumo),
    order: Number.isFinite(Number(row.ordem)) && cellText(row.ordem) !== '' ? Number(row.ordem) : Number.MAX_SAFE_INTEGER, index,
  })).filter((entry) => entry.name).sort((a, b) => a.order - b.order || a.index - b.index);
  return {
    list: entries.map(({ name, group }) => ({ name, group })),
    catalog: {
      categories: entries.map((entry) => entry.name),
      groups: [...new Set(entries.map((entry) => entry.group).filter(Boolean))],
      summary: new Map(entries.map((entry) => [entry.name.toLowerCase(), entry.counts])),
      groupOf: new Map(entries.filter((entry) => entry.group).map((entry) => [entry.name.toLowerCase(), entry.group])),
    },
  };
}

function operatorTest(operator: string, expected: unknown): ((actual: unknown) => boolean) | null {
  switch (plain(operator)) {
    case 'igual': case '=': case '==': return (actual) => sameValue(actual, expected);
    case 'comeca com': case 'comeca': return (actual) => {
      const a = normalizeNumeric(actual) ?? plain(actual), b = normalizeNumeric(expected) ?? plain(expected);
      return b !== '' && a.startsWith(b);
    };
    case 'contem': return (actual) => plain(expected) !== '' && plain(actual).includes(plain(expected));
    case 'regex': {
      try {
        const pattern = new RegExp(cellText(expected), 'iu');
        return (actual) => pattern.test(cellText(actual));
      } catch { return null; } // An invalid pattern skips the rule instead of failing the load.
    }
    default: return null;
  }
}

interface Parsed { rules: Array<Rule & { special?: 'cnae' }>; fallback: Fallback | null; fallbackPriority: number | null }

/**
 * Reads `regras`. The `cnae` and `(qualquer)` rows may have their cells shifted left, so they are
 * recognized by `campo` and read from the non-empty cells after it.
 */
function parseRules(rows: unknown[][]): Parsed {
  const headers = (rows[0] ?? []).map(plain);
  const at = (name: string) => headers.indexOf(name);
  const [iPriority, iField, iOperator, iValue, iCategory, iGroup, iActive] =
    ['prioridade', 'campo', 'operador', 'valor', 'categoria', 'grupo', 'ativa'].map(at);
  const rules: Parsed['rules'] = [];
  let fallback: { priority: number; value: Fallback } | null = null;
  for (const row of rows.slice(1)) {
    const field = plain(row[iField]);
    if (!field) continue;
    const priority = cellText(row[iPriority]) !== '' && Number.isFinite(Number(row[iPriority])) ? Number(row[iPriority]) : Number.MAX_SAFE_INTEGER;
    if (field === '(qualquer)' || field === 'cnae') {
      const rest = row.slice(iField + 1).filter((cell) => cellText(cell) !== '');
      if (rest.some(isNo)) continue;
      if (field === 'cnae') { rules.push({ priority, special: 'cnae', test: () => true, category: '', group: '', detail: '' }); continue; }
      const category = cellText(row[iCategory]), group = cellText(row[iGroup]);
      const value = { ...(category ? { category, group } : { category: cellText(rest[0]), group: cellText(rest[1]) }), detail: `#${priority}` };
      if (value.category && (!fallback || priority < fallback.priority)) fallback = { priority, value };
      continue;
    }
    if (!isYes(row[iActive])) continue;
    const check = operatorTest(cellText(row[iOperator]), row[iValue]);
    if (!check) continue;
    const detail = `#${priority} ${cellText(row[iField])} ${cellText(row[iOperator])} ${cellText(row[iValue])}`;
    rules.push({ priority, test: (tx) => check(tx[field]), category: cellText(row[iCategory]), group: cellText(row[iGroup]), detail });
  }
  rules.sort((a, b) => a.priority - b.priority);
  const chosen = fallback as { priority: number; value: Fallback } | null;
  return { rules, fallback: chosen ? chosen.value : null, fallbackPriority: chosen ? chosen.priority : null };
}

/** Builds the classification engine from the workbook tabs (all optional, keyed by lowercase tab name). */
export function buildClassifier(tabs: Tabs): Classifier {
  const { list, catalog } = parseCategories(tabs.categorias ?? []);
  const groupOf = new Map(list.map((item) => [item.name.toLowerCase(), item.group]));
  const { rules, fallback, fallbackPriority } = parseRules(tabs.regras ?? []);

  const adjustments = new Map<string, Adjustment>();
  // Rows are only appended, so the last row for a transaction is the newest.
  for (const row of table(tabs.ajustes ?? [], true)) {
    const id = cellText(row.transaction_id);
    const category = cellText(row.categoria), group = cellText(row.grupo);
    // A row with neither changes nothing, so it must not hide an older one.
    if (id && (category || group)) adjustments.set(id, { category, group, reason: cellText(row.motivo), date: adjustmentDate(row.criado_em) });
  }
  const people = new Map<string, { category: string; name: string }>();
  for (const row of table(tabs.pessoas ?? [], true)) {
    if (cellText(row.documento) && cellText(row.categoria_padrao)) people.set(keyOf(row.documento), { category: cellText(row.categoria_padrao), name: cellText(row.nome) });
  }
  const cnaeByCompany = new Map<string, string>();
  for (const row of table(tabs.empresas ?? [], true)) {
    const code = cellText(row.cnae_principal).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (cellText(row.cnpj) && code) cnaeByCompany.set(keyOf(row.cnpj), code);
  }
  const prefixes = table(tabs.cnae_categoria ?? [], true).map((row) => ({
    prefix: cellText(row.prefixo_cnae).replace(/\D/g, '').replace(/^0+(?=\d)/, ''), category: cellText(row.categoria), group: cellText(row.grupo), description: cellText(row.descricao),
  })).filter((item) => item.prefix && item.category).sort((a, b) => b.prefix.length - a.prefix.length);
  const retired = list.find((item) => item.group.toLowerCase() === reserveGroup && /^retirad/i.test(plain(item.name)));

  const cnaeMatch = (tx: Tx) => {
    const code = cnaeByCompany.get(keyOf(tx.documento_contraparte));
    const hit = code ? prefixes.find((item) => code.startsWith(item.prefix)) : undefined;
    return hit && code ? { ...hit, code } : undefined;
  };

  /** Applies the "A / B" convention, the group lookup in `categorias` and the reserve inflow case. */
  function resolve(categoryRaw: string, groupRaw: string, tx: Tx): { category: string; group: string } {
    const inflow = isInflow(tx);
    let category = pick(categoryRaw, inflow);
    let group = pick(groupRaw, inflow) || groupOf.get(category.toLowerCase()) || (inflow ? 'Entrada' : 'Gasto');
    // Money coming back from the reserve uses the reserve category named "Retirado...", when the workbook has one.
    if (inflow && group.toLowerCase() === reserveGroup && retired && !/^retirad/i.test(plain(category))) {
      category = retired.name; group = retired.group;
    }
    return { category, group };
  }

  return {
    catalog, adjustments, fallbackPriority, automatic,
    classify(tx) { const { category, group } = classifyWithSource(tx); return { category, group }; },
    classifyWithSource,
  };
  function classifyWithSource(tx: Tx): Classification {
    const base = automatic(tx);
    const change = adjustments.get(cellText(tx.transaction_id));
    if (!change) return base;
    const category = change.category || base.category;
    const group = change.group || (change.category ? groupOf.get(change.category.toLowerCase()) : '') || base.group;
    return { category, group, source: { kind: 'adjustment', detail: [change.date, change.reason].filter(Boolean).join(' · ') } };
  }
  function automatic(tx: Tx): Classification {
    const done = (resolved: { category: string; group: string }, source: ClassSource) => ({ ...resolved, source });
    for (const rule of rules) {
      if (rule.special === 'cnae') {
        const hit = cnaeMatch(tx);
        if (hit) return done(resolve(hit.category, hit.group, tx), { kind: 'cnae', detail: [hit.code, hit.description].filter(Boolean).join(' · ') });
      } else if (rule.test(tx)) return done(resolve(rule.category, rule.group, tx), { kind: 'rule', detail: rule.detail });
    }
    const person = people.get(keyOf(tx.documento_contraparte));
    if (person && cellText(tx.documento_contraparte)) return done(resolve(person.category, '', tx), { kind: 'person', detail: person.name });
    if (fallback) return done(resolve(fallback.category, fallback.group, tx), { kind: 'fallback', detail: fallback.detail });
    return done(resolve('', '', tx), { kind: 'fallback', detail: '' });
  }
}

/** `criado_em` as YYYY-MM-DD: ISO text or a spreadsheet date serial. */
function adjustmentDate(value: unknown): string {
  const text = cellText(value);
  if (/^\d+(\.\d+)?$/.test(text)) return new Date(Date.UTC(1899, 11, 30) + Number(text) * 86_400_000).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text;
}
