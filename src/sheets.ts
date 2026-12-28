import { buildClassifier, emptyCatalog, isInflow, type Catalog, type ClassSource, type Classification, type Tabs, type Tx } from './classify';
import { applyBankRefunds, applyCardPayments, applyRefunds, type CardEntry } from './cards';
import { cellText, headerNames, keyOf, plain, table } from './cells';
import { readableColor } from './colors';
import { parseBudgets, type Budgets } from './budgets';

export interface Transaction {
  id: string;
  date: string;
  month: string;
  account: string;
  description: string;
  type: string;
  group: string;
  category: string;
  amount: number;
  /** Account nickname (`contas.apelido`), when it adds to the bank name. */
  accountLabel?: string;
  /** The account's own color (`contas.cor_escura`), readable like the bank color; only set for an account with an `apelido`. */
  accountColor?: string;
  /** Display name: company name from `empresas.razao_social`, or person name from `pessoas.nome`, when `documento_contraparte` matches. */
  counterparty?: string;
  /** Bank name color: a validated `#rrggbb` that is readable on the dark interface. */
  color?: string;
  /** Classification: why the category was chosen, and whether it still needs a human look (fallback, or empty in the legacy layout). */
  source?: ClassSource;
  review?: boolean;
  /** Counterparty document (`documento_contraparte`), for rules and suggestions. */
  document?: string;
  /** Merchant name (`estabelecimento`), when the workbook has it. */
  merchant?: string;
  /** `contas.account_id` of the row, used to tell cards apart. */
  accountId?: string;
  /** Last digits of the card (`cartao_final`), when the row is a card purchase. */
  cardFinal?: string;
  /** Card bill due date (`fatura_vencimento`) as `YYYY-MM-DD`; absent when not a card row. */
  billDue?: string;
  /** Installment `number` of `total` (`parcela` and `total_parcelas`), when the purchase is paid in installments. */
  installment?: { number: number; total: number };
  /** A refund: counts as negative spending. */
  refund?: boolean;
}
export interface SheetSettings {
  spreadsheetId: string;
  accessToken: string;
}
export type SheetsErrorCode =
  | 'AUTH'
  | 'NO_ACCESS'
  | 'MISSING_TRANSACTIONS_SHEET'
  | 'MISSING_ADJUSTMENTS_SHEET'
  | 'MISSING_BUDGETS_SHEET'
  | 'MISSING_HEADERS'
  | 'READ'
  | 'WRITE';

/** Typed failure from the Sheets REST API. It never carries tokens or cell values. */
export class SheetsError extends Error {
  readonly code: SheetsErrorCode;
  readonly missing: string[];
  constructor(code: SheetsErrorCode, missing: string[] = []) {
    super(code);
    this.name = 'SheetsError';
    this.code = code;
    this.missing = missing;
  }
}

export const transactionSheet = 'classificado';
export const workbookSheets = { transactions: 'transacoes', accounts: 'contas' } as const;
/** Optional tabs read next to the transactions, by layout. */
const workbookTabs = ['transacoes', 'contas', 'instituicoes', 'categorias', 'regras', 'pessoas', 'empresas', 'cnae_categoria', 'ajustes', 'orcamentos'] as const;
const workbookColumns: Record<string, string> = { transacoes: 'A:S', contas: 'A:Z', instituicoes: 'A:F', categorias: 'A:E', regras: 'A:I', pessoas: 'A:E', empresas: 'A:F', cnae_categoria: 'A:D', ajustes: 'A:E', orcamentos: 'A:C', classificado: 'A:M' };
export const requiredWorkbookHeaders = ['transaction_id', 'data', 'valor'] as const;
export const adjustmentSheet = 'ajustes';
export const budgetSheet = 'orcamentos';
export const budgetHeaders = ['categoria', 'limite', 'criado_em'] as const;
export const requiredTransactionHeaders = ['Transaction ID', 'Data', 'Valor com Sinal', 'Grupo', 'Categoria'] as const;
export const adjustmentHeaders = ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'] as const;
const api = 'https://sheets.googleapis.com/v4/spreadsheets';

function quoteSheet(name: string): string { return `'${name.replaceAll("'", "''")}'`; }
function spreadsheetUrl(settings: SheetSettings, path = ''): URL {
  return new URL(`${api}/${encodeURIComponent(settings.spreadsheetId)}${path}`);
}
function valuesUrl(settings: SheetSettings, range: string, suffix = ''): URL {
  return spreadsheetUrl(settings, `/values/${encodeURIComponent(range)}${suffix}`);
}
function authorization(settings: SheetSettings): Record<string, string> {
  return { Authorization: `Bearer ${settings.accessToken}` };
}

type Failure = SheetsErrorCode | 'MISSING_SHEET';
async function failure(response: Response, fallback: 'READ' | 'WRITE'): Promise<Failure> {
  if (response.status === 401) return 'AUTH';
  if (response.status === 403 || response.status === 404) return 'NO_ACCESS';
  if (response.status === 400) {
    try {
      const body = await response.json() as { error?: { message?: string } };
      if (body.error?.message?.includes('Unable to parse range')) return 'MISSING_SHEET';
    } catch { /* The body is optional; fall through to the generic failure. */ }
  }
  return fallback;
}

/** Sheet titles of the spreadsheet. Needs only the metadata, not the cells. */
async function sheetTitles(settings: SheetSettings): Promise<string[]> {
  const url = spreadsheetUrl(settings);
  url.searchParams.set('fields', 'sheets.properties.title');
  const response = await fetch(url, { headers: authorization(settings), cache: 'no-store' });
  if (!response.ok) {
    const code = await failure(response, 'READ');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'READ' : code);
  }
  const data = await response.json() as { sheets?: Array<{ properties?: { title?: string } }> };
  return (data.sheets ?? []).map((sheet) => sheet.properties?.title ?? '');
}

/** Reads several tabs in one request. Serial dates and numbers stay unformatted. */
async function batchValues(settings: SheetSettings, ranges: string[]): Promise<unknown[][][]> {
  const url = spreadsheetUrl(settings, '/values:batchGet');
  for (const range of ranges) url.searchParams.append('ranges', range);
  url.searchParams.set('valueRenderOption', 'UNFORMATTED_VALUE');
  url.searchParams.set('dateTimeRenderOption', 'SERIAL_NUMBER');
  const response = await fetch(url, { headers: authorization(settings), cache: 'no-store' });
  if (!response.ok) {
    const code = await failure(response, 'READ');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'READ' : code);
  }
  const data = await response.json() as { valueRanges?: Array<{ values?: unknown[][] }> };
  return ranges.map((_, index) => data.valueRanges?.[index]?.values ?? []);
}

export function dateCell(value: unknown): string {
  if (typeof value === 'number' || (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value))) {
    const serial = Number(value);
    return new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000).toISOString().slice(0, 10);
  }
  if (typeof value !== 'string' || !value) return '';
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  if (iso) return iso[1];
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

/** Returns the required `classificado` headers that are absent from the first row. */
export function missingHeaders(rows: unknown[][]): string[] {
  const present = new Set(headerNames(rows));
  return requiredTransactionHeaders.filter((name) => !present.has(name));
}

/** Maps raw sheet rows to transactions. The newest adjustment for a transaction wins. */
export function parseTransactions(transactionRows: unknown[][], adjustmentRows: unknown[][]): Transaction[] {
  const missing = missingHeaders(transactionRows);
  if (missing.length) throw new SheetsError('MISSING_HEADERS', missing);
  const changes = new Map<string, Record<string, unknown>>();
  for (const adjustment of table(adjustmentRows)) {
    const id = String(adjustment.transaction_id ?? '');
    // Rows are only ever appended, so the last row for a transaction is the newest.
    // `criado_em` is not compared: older rows may hold date serials instead of ISO text.
    // A row with neither category nor group changes nothing, so it must not hide an older one.
    if (id && (cellText(adjustment.categoria) || cellText(adjustment.grupo))) changes.set(id, adjustment);
  }
  return table(transactionRows).map((row) => {
    const id = String(row['Transaction ID'] ?? '');
    const change = changes.get(id);
    const date = dateCell(row.Data);
    const category = String(change?.categoria || row.Categoria || '');
    return {
      id,
      date,
      month: String(row['Mês (AAAA-MM)'] || date.slice(0, 7)),
      account: String(row['Banco/Conexão'] || ''),
      description: String(row.Descrição || ''),
      type: String(row['Tipo Original'] || ''),
      group: String(change?.grupo || row.Grupo || ''),
      category,
      amount: Number(row['Valor com Sinal'] || 0),
      source: change ? { kind: 'adjustment' as const, detail: String(change.motivo || '') } : { kind: 'legacy' as const, detail: '' },
      review: !category,
    };
  }).filter((row) => row.id);
}

/** Which workbook layout the tab titles describe, or null when neither is present. */
export function detectLayout(titles: string[]): 'workbook' | 'legacy' | null {
  const has = (name: string) => titles.some((title) => title.toLowerCase() === name);
  if (has(workbookSheets.transactions) && has(workbookSheets.accounts)) return 'workbook';
  return has(transactionSheet) ? 'legacy' : null;
}

export interface Workbook { rows: Transaction[]; catalog: Catalog; budgets: Budgets; tabs?: Tabs }

/** Bank names and colors by `connection_id`, from `instituicoes`. */
function institutions(rows: unknown[][] | undefined): Map<string, { name: string; color: string }> {
  const map = new Map<string, { name: string; color: string }>();
  for (const row of table(rows ?? [], true)) {
    const name = cellText(row.nome);
    if (name) map.set(keyOf(row.connection_id), { name, color: readableColor(row.cor_escura) });
  }
  return map;
}

function toNumber(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(cellText(value).replace(',', '.'));
  return Number.isFinite(number) ? number : 0;
}

/** Maps the `transacoes`, `contas`, `instituicoes` and classification tabs to transactions. */
export function parseWorkbook(tabs: Tabs): Workbook {
  const rows = tabs.transacoes ?? [];
  const present = new Set(headerNames(rows, true));
  const missing = requiredWorkbookHeaders.filter((name) => !present.has(name));
  if (missing.length) throw new SheetsError('MISSING_HEADERS', missing);

  const banks = institutions(tabs.instituicoes);
  const accounts = new Map<string, { connection: string; label: string; color: string; card: boolean }>();
  for (const row of table(tabs.contas ?? [], true)) {
    accounts.set(keyOf(row.account_id), { connection: keyOf(row.connection_id), label: cellText(row.apelido), color: readableColor(row.cor_escura), card: plain(row.tipo) === 'cartao' });
  }
  const companies = new Map<string, string>();
  for (const row of table(tabs.empresas ?? [], true)) {
    const name = cellText(row.razao_social);
    if (name && cellText(row.cnpj)) companies.set(keyOf(row.cnpj), name);
  }
  const people = new Map<string, string>();
  for (const row of table(tabs.pessoas ?? [], true)) {
    const name = cellText(row.nome);
    if (name && cellText(row.documento)) people.set(keyOf(row.documento), name);
  }
  const classifier = buildClassifier(tabs);
  const entries = table(rows, true).filter((row) => cellText(row.transaction_id)).map((row: Tx): CardEntry => {
    const id = cellText(row.transaction_id);
    const date = dateCell(row.data);
    const account = accounts.get(keyOf(row.account_id));
    const bank = account ? banks.get(account.connection) : undefined;
    const name = bank?.name || account?.label || '';
    const { category, group, source } = classifier.classifyWithSource(row);
    const item: Transaction = {
      id, date, month: date.slice(0, 7), account: name, description: cellText(row.descricao),
      type: cellText(row.operation_type), group, category, amount: toNumber(row.valor),
      source, review: source.kind === 'fallback',
    };
    if (cellText(row.documento_contraparte)) item.document = cellText(row.documento_contraparte);
    if (cellText(row.estabelecimento)) item.merchant = cellText(row.estabelecimento);
    const partyName = item.document ? companies.get(keyOf(item.document)) ?? people.get(keyOf(item.document)) : undefined;
    if (partyName) item.counterparty = partyName;
    if (account?.label && account.label !== name) item.accountLabel = account.label;
    if (bank?.color) item.color = bank.color;
    if (account?.label && account.color) item.accountColor = account.color;
    const accountId = cellText(row.account_id), cardFinal = cellText(row.cartao_final);
    if (accountId) item.accountId = accountId;
    if (cardFinal) item.cardFinal = cardFinal;
    const billDue = dateCell(row.fatura_vencimento);
    if (billDue) item.billDue = billDue;
    const number = toNumber(row.parcela), total = toNumber(row.total_parcelas);
    if (number >= 1 && total >= 2 && number <= total) item.installment = { number, total };
    const inflow = isInflow(row);
    return {
      item, inflow, card: !!account?.card, connection: account?.connection ?? '',
      base: classifier.automatic(row),
      asOutflow: (): Classification => classifier.automatic({ ...row, sentido: 'OUTFLOW', valor: -Math.abs(item.amount) }),
    };
  });
  applyCardPayments(entries, classifier.catalog);
  applyRefunds(entries);
  applyBankRefunds(entries);
  const result = entries.map((entry) => entry.item);
  return { rows: result, catalog: classifier.catalog, tabs, budgets: parseBudgets(tabs.orcamentos ?? []) };
}

/** Legacy `classificado` workbook, with bank colors when an `instituicoes` tab matches `Banco/Conexão`. */
export function parseLegacy(tabs: Tabs): Workbook {
  const rows = parseTransactions(tabs.classificado ?? [], tabs.ajustes ?? []);
  const byName = new Map([...institutions(tabs.instituicoes).values()].map((bank) => [plain(bank.name), bank.color]));
  for (const row of rows) {
    const color = byName.get(plain(row.account));
    if (color) row.color = color;
  }
  return { rows, catalog: emptyCatalog, tabs, budgets: parseBudgets(tabs.orcamentos ?? []) };
}

export async function readWorkbook(settings: SheetSettings): Promise<Workbook> {
  const titles = await sheetTitles(settings);
  const layout = detectLayout(titles);
  if (!layout) throw new SheetsError('MISSING_TRANSACTIONS_SHEET');
  const wanted = layout === 'workbook' ? [...workbookTabs] : ['classificado', 'ajustes', 'instituicoes', 'orcamentos'];
  const found = wanted.map((name) => ({ name, title: titles.find((title) => title.toLowerCase() === name) })).filter((tab): tab is { name: string; title: string } => !!tab.title);
  const data = await batchValues(settings, found.map((tab) => `${quoteSheet(tab.title)}!${workbookColumns[tab.name]}`));
  const tabs: Tabs = Object.fromEntries(found.map((tab, index) => [tab.name, data[index]]));
  return layout === 'workbook' ? parseWorkbook(tabs) : parseLegacy(tabs);
}

/** Writes the header row of `ajustes`. */
async function writeAdjustmentHeaders(settings: SheetSettings): Promise<void> {
  const url = valuesUrl(settings, `${quoteSheet(adjustmentSheet)}!A1:E1`);
  url.searchParams.set('valueInputOption', 'RAW');
  const response = await fetch(url, {
    method: 'PUT',
    headers: { ...authorization(settings), 'Content-Type': 'application/json' },
    body: JSON.stringify({ values: [[...adjustmentHeaders]] }),
    cache: 'no-store',
  });
  if (!response.ok) {
    const code = await failure(response, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'WRITE' : code);
  }
}

/** Rows appended to `ajustes`: one per transaction, all with the same category and group. */
export function adjustmentRows(transactionIds: string[], category: string, group: string, now = new Date()): string[][] {
  const stamp = now.toISOString();
  return transactionIds.map((id) => [id, category, group, 'Updated in Finance', stamp]);
}

/**
 * Appends adjustment rows in one request. Throws `MISSING_ADJUSTMENTS_SHEET` when the tab does not exist.
 * An existing but empty tab gets its header row first, so the row is not read as the header.
 */
export async function saveAdjustments(settings: SheetSettings, transactionIds: string[], category: string, group: string): Promise<void> {
  const probe = valuesUrl(settings, `${quoteSheet(adjustmentSheet)}!A1:E1`);
  const head = await fetch(probe, { headers: authorization(settings), cache: 'no-store' });
  if (!head.ok) {
    const code = await failure(head, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'MISSING_ADJUSTMENTS_SHEET' : code);
  }
  const existing = await head.json() as { values?: unknown[][] };
  if (!existing.values?.[0]?.length) await writeAdjustmentHeaders(settings);
  const url = valuesUrl(settings, `${quoteSheet(adjustmentSheet)}!A:E`, ':append');
  url.searchParams.set('valueInputOption', 'RAW');
  url.searchParams.set('insertDataOption', 'INSERT_ROWS');
  const response = await fetch(url, {
    method: 'POST',
    headers: { ...authorization(settings), 'Content-Type': 'application/json' },
    body: JSON.stringify({ values: adjustmentRows(transactionIds, category, group) }),
    cache: 'no-store',
  });
  if (!response.ok) {
    const code = await failure(response, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'MISSING_ADJUSTMENTS_SHEET' : code);
  }
}

/** Appends one adjustment row. */
export function saveAdjustment(settings: SheetSettings, transactionId: string, category: string, group: string): Promise<void> {
  return saveAdjustments(settings, [transactionId], category, group);
}

/** Appends one row to `regras` (A:I). RAW keeps digit-only documents as text. Existing rows are never touched. */
export async function appendRule(settings: SheetSettings, row: string[]): Promise<void> {
  const url = valuesUrl(settings, `${quoteSheet('regras')}!A:I`, ':append');
  url.searchParams.set('valueInputOption', 'RAW');
  url.searchParams.set('insertDataOption', 'INSERT_ROWS');
  const response = await fetch(url, {
    method: 'POST',
    headers: { ...authorization(settings), 'Content-Type': 'application/json' },
    body: JSON.stringify({ values: [row] }),
    cache: 'no-store',
  });
  if (!response.ok) {
    const code = await failure(response, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'WRITE' : code);
  }
}

/** Creates the `ajustes` tab with its header row. */
export async function createAdjustmentsSheet(settings: SheetSettings): Promise<void> {
  const create = await fetch(spreadsheetUrl(settings, ':batchUpdate'), {
    method: 'POST',
    headers: { ...authorization(settings), 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [{ addSheet: { properties: { title: adjustmentSheet } } }] }),
    cache: 'no-store',
  });
  if (!create.ok) {
    const code = await failure(create, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'WRITE' : code);
  }
  await writeAdjustmentHeaders(settings);
}

/** Writes the header row of `orcamentos`. */
async function writeBudgetHeaders(settings: SheetSettings): Promise<void> {
  const url = valuesUrl(settings, `${quoteSheet(budgetSheet)}!A1:C1`);
  url.searchParams.set('valueInputOption', 'RAW');
  const response = await fetch(url, {
    method: 'PUT',
    headers: { ...authorization(settings), 'Content-Type': 'application/json' },
    body: JSON.stringify({ values: [[...budgetHeaders]] }),
    cache: 'no-store',
  });
  if (!response.ok) {
    const code = await failure(response, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'WRITE' : code);
  }
}

/**
 * Appends one budget row; a `null` limit appends a blank limit, which removes the budget.
 * Throws `MISSING_BUDGETS_SHEET` when the tab does not exist. An empty tab gets its header row first.
 */
export async function saveBudget(settings: SheetSettings, category: string, limit: number | null): Promise<void> {
  const probe = valuesUrl(settings, `${quoteSheet(budgetSheet)}!A1:C1`);
  const head = await fetch(probe, { headers: authorization(settings), cache: 'no-store' });
  if (!head.ok) {
    const code = await failure(head, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'MISSING_BUDGETS_SHEET' : code);
  }
  const existing = await head.json() as { values?: unknown[][] };
  if (!existing.values?.[0]?.length) await writeBudgetHeaders(settings);
  const url = valuesUrl(settings, `${quoteSheet(budgetSheet)}!A:C`, ':append');
  url.searchParams.set('valueInputOption', 'RAW');
  url.searchParams.set('insertDataOption', 'INSERT_ROWS');
  const response = await fetch(url, {
    method: 'POST',
    headers: { ...authorization(settings), 'Content-Type': 'application/json' },
    body: JSON.stringify({ values: [[category, limit ?? '', new Date().toISOString()]] }),
    cache: 'no-store',
  });
  if (!response.ok) {
    const code = await failure(response, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'MISSING_BUDGETS_SHEET' : code);
  }
}

/** Creates the `orcamentos` tab with its header row. */
export async function createBudgetsSheet(settings: SheetSettings): Promise<void> {
  const create = await fetch(spreadsheetUrl(settings, ':batchUpdate'), {
    method: 'POST',
    headers: { ...authorization(settings), 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [{ addSheet: { properties: { title: budgetSheet } } }] }),
    cache: 'no-store',
  });
  if (!create.ok) {
    const code = await failure(create, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'WRITE' : code);
  }
  await writeBudgetHeaders(settings);
}
