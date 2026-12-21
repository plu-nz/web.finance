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
export const adjustmentSheet = 'ajustes';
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

async function values(settings: SheetSettings, sheet: string, columns: string): Promise<unknown[][]> {
  const url = valuesUrl(settings, `${quoteSheet(sheet)}!${columns}`);
  url.searchParams.set('valueRenderOption', 'UNFORMATTED_VALUE');
  const response = await fetch(url, { headers: authorization(settings), cache: 'no-store' });
  if (!response.ok) {
    const code = await failure(response, 'READ');
    throw new SheetsError(code === 'MISSING_SHEET'
      ? (sheet === adjustmentSheet ? 'MISSING_ADJUSTMENTS_SHEET' : 'MISSING_TRANSACTIONS_SHEET')
      : code);
  }
  const data = await response.json() as { values?: unknown[][] };
  return data.values ?? [];
}

function headerNames(rows: unknown[][]): string[] {
  return (rows[0] ?? []).map((value) => String(value ?? '').trim());
}
function objects(rows: unknown[][]): Array<Record<string, unknown>> {
  if (!rows.length) return [];
  const headers = headerNames(rows);
  return rows.slice(1).filter((row) => row.some((value) => value !== '' && value != null)).map((row) =>
    Object.fromEntries(headers.map((header, index) => [header, row[index] ?? '']))
  );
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
  for (const adjustment of objects(adjustmentRows)) {
    const id = String(adjustment.transaction_id ?? '');
    if (!id) continue;
    const previous = changes.get(id);
    const stamp = String(adjustment.criado_em ?? '');
    const previousStamp = String(previous?.criado_em ?? '');
    // Appended rows are chronological, so a later row wins unless it is provably older.
    if (!previous || !stamp || !previousStamp || stamp >= previousStamp) changes.set(id, adjustment);
  }
  return objects(transactionRows).map((row) => {
    const id = String(row['Transaction ID'] ?? '');
    const change = changes.get(id);
    const date = dateCell(row.Data);
    return {
      id,
      date,
      month: String(row['Mês (AAAA-MM)'] || date.slice(0, 7)),
      account: String(row['Banco/Conexão'] || ''),
      description: String(row.Descrição || ''),
      type: String(row['Tipo Original'] || ''),
      group: String(change?.grupo || row.Grupo || ''),
      category: String(change?.categoria || row.Categoria || ''),
      amount: Number(row['Valor com Sinal'] || 0),
    };
  }).filter((row) => row.id);
}

export async function readTransactions(settings: SheetSettings): Promise<Transaction[]> {
  const [transactionRows, adjustmentRows] = await Promise.all([
    values(settings, transactionSheet, 'A:M'),
    values(settings, adjustmentSheet, 'A:E').catch((error: unknown) => {
      // A workbook without `ajustes` simply has no adjustments yet.
      if (error instanceof SheetsError && error.code === 'MISSING_ADJUSTMENTS_SHEET') return [];
      throw error;
    }),
  ]);
  return parseTransactions(transactionRows, adjustmentRows);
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

/**
 * Appends one adjustment row. Throws `MISSING_ADJUSTMENTS_SHEET` when the tab does not exist.
 * An existing but empty tab gets its header row first, so the row is not read as the header.
 */
export async function saveAdjustment(settings: SheetSettings, transactionId: string, category: string, group: string): Promise<void> {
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
    body: JSON.stringify({ values: [[transactionId, category, group, 'Updated in Finance', new Date().toISOString()]] }),
    cache: 'no-store',
  });
  if (!response.ok) {
    const code = await failure(response, 'WRITE');
    throw new SheetsError(code === 'MISSING_SHEET' ? 'MISSING_ADJUSTMENTS_SHEET' : code);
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
