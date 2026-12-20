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

const transactionSheet = 'classificado';
const adjustmentSheet = 'ajustes';

function quoteSheet(name: string): string { return `'${name.replaceAll("'", "''")}'`; }

async function values(settings: SheetSettings, range: string): Promise<unknown[][]> {
  const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(settings.spreadsheetId)}/values/${encodeURIComponent(range)}`);
  url.searchParams.set('valueRenderOption', 'UNFORMATTED_VALUE');
  const response = await fetch(url, { headers: { Authorization: `Bearer ${settings.accessToken}` }, cache: 'no-store' });
  if (response.status === 401) throw new Error('GOOGLE_AUTH');
  if (!response.ok) throw new Error('SHEETS_READ');
  const data = await response.json() as { values?: unknown[][] };
  return data.values ?? [];
}

function objects(rows: unknown[][]): Array<Record<string, unknown>> {
  if (!rows.length) return [];
  const headers = rows[0].map((value) => String(value ?? '').trim());
  return rows.slice(1).filter((row) => row.some((value) => value !== '' && value != null)).map((row) =>
    Object.fromEntries(headers.map((header, index) => [header, row[index] ?? '']))
  );
}

function dateCell(value: unknown): string {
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

export async function readTransactions(settings: SheetSettings): Promise<Transaction[]> {
  const [transactionRows, adjustmentRows] = await Promise.all([
    values(settings, `${quoteSheet(transactionSheet)}!A:M`),
    values(settings, `${quoteSheet(adjustmentSheet)}!A:E`),
  ]);
  const changes = new Map<string, Record<string, unknown>>();
  for (const adjustment of objects(adjustmentRows)) {
    if (adjustment.transaction_id) changes.set(String(adjustment.transaction_id), adjustment);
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

export async function saveAdjustment(settings: SheetSettings, transactionId: string, category: string, group: string): Promise<void> {
  const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(settings.spreadsheetId)}/values/${encodeURIComponent(`${quoteSheet(adjustmentSheet)}!A:E`)}:append`);
  url.searchParams.set('valueInputOption', 'USER_ENTERED');
  url.searchParams.set('insertDataOption', 'INSERT_ROWS');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${settings.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ values: [[transactionId, category, group, 'Updated in Finance', new Date().toISOString()]] }),
    cache: 'no-store',
  });
  if (response.status === 401) throw new Error('GOOGLE_AUTH');
  if (!response.ok) throw new Error('SHEETS_WRITE');
}
