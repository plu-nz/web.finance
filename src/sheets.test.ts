import { afterEach, describe, expect, it, vi } from 'vitest';
import { SheetsError, createAdjustmentsSheet, dateCell, parseTransactions, parseWorkbook, saveAdjustment } from './sheets';

const settings = { spreadsheetId: 'sheet-1', accessToken: 'secret-token' };
const header = ['Transaction ID', 'Data', 'Mês (AAAA-MM)', 'Banco/Conexão', 'Descrição', 'Tipo Original', 'Operation Type', 'Contraparte', 'Documento', 'Cartão/Fatura', 'Valor com Sinal', 'Grupo', 'Categoria'];
function row(id: string, date: unknown, amount: number, group = 'Gasto', category = 'Mercado') {
  return [id, date, '', 'Banco A', `Compra ${id}`, 'Débito', '', '', '', '', amount, group, category];
}
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => vi.unstubAllGlobals());

describe('parseTransactions', () => {
  it('maps header names to transaction fields', () => {
    const [item] = parseTransactions([header, row('t1', '2024-03-05', -42.5)], []);
    expect(item).toMatchObject({
      id: 't1', date: '2024-03-05', month: '2024-03', account: 'Banco A', description: 'Compra t1',
      type: 'Débito', group: 'Gasto', category: 'Mercado', amount: -42.5,
    });
  });

  it('skips blank rows and rows without an id', () => {
    const rows = parseTransactions([header, [], row('', '2024-01-01', 1), row('t2', '2024-01-02', 2)], []);
    expect(rows.map((item) => item.id)).toEqual(['t2']);
  });

  it('applies the newest adjustment', () => {
    const adjustments = [
      ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'],
      ['t1', 'Lazer', 'Gasto', '', '2024-04-01T10:00:00.000Z'],
      ['t1', 'Viagem', 'Compra no cartão', '', '2024-04-02T10:00:00.000Z'],
    ];
    const [item] = parseTransactions([header, row('t1', '2024-03-05', -1)], adjustments);
    expect(item.category).toBe('Viagem');
    expect(item.group).toBe('Compra no cartão');
  });

  it('lets the last adjustment row win even when older rows hold date serials', () => {
    const adjustments = [
      ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'],
      ['t1', 'Lazer', 'Gasto', '', 46012.5],
      ['t1', 'Viagem', 'Compra no cartão', '', '2026-12-21T10:00:00.000Z'],
    ];
    const [item] = parseTransactions([header, row('t1', '2024-03-05', -1)], adjustments);
    expect(item.category).toBe('Viagem');
  });
  it('reports missing required headers', () => {
    const rows = [header.filter((name) => name !== 'Grupo' && name !== 'Data'), ['t1']];
    expect(() => parseTransactions(rows, [])).toThrowError(SheetsError);
    try { parseTransactions(rows, []); } catch (error) {
      expect((error as SheetsError).code).toBe('MISSING_HEADERS');
      expect((error as SheetsError).missing).toEqual(['Data', 'Grupo']);
    }
  });

  it('reports every required header for an empty sheet', () => {
    try { parseTransactions([], []); } catch (error) {
      expect((error as SheetsError).missing).toHaveLength(5);
    }
  });
});

describe('dateCell', () => {
  it('converts Sheets serial numbers', () => {
    expect(dateCell(45292)).toBe('2024-01-01');
    expect(dateCell('45292')).toBe('2024-01-01');
  });
  it('parses ISO strings and ignores junk', () => {
    expect(dateCell('2024-03-05')).toBe('2024-03-05');
    expect(dateCell('2024-03-05T23:59:00-03:00')).toBe('2024-03-05');
    expect(dateCell('not a date')).toBe('');
    expect(dateCell('')).toBe('');
  });
});

describe('saveAdjustment', () => {
  const existingHeader = [['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em']];
  function sheetMock(headerValues?: unknown[][]) {
    return vi.fn(async (_url: URL, init?: RequestInit) => init?.method ? json({}) : json(headerValues ? { values: headerValues } : {}));
  }

  it('appends a RAW row without caching', async () => {
    const fetchMock = sheetMock(existingHeader);
    vi.stubGlobal('fetch', fetchMock);
    await saveAdjustment(settings, '=t1', '=SUM(A1)', 'Gasto');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as unknown as [URL, RequestInit];
    expect(url.pathname).toContain(':append');
    expect(url.searchParams.get('valueInputOption')).toBe('RAW');
    expect(url.searchParams.get('insertDataOption')).toBe('INSERT_ROWS');
    expect(init.method).toBe('POST');
    expect(init.cache).toBe('no-store');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
    const [[id, category, group, , createdAt]] = JSON.parse(String(init.body)).values;
    expect([id, category, group]).toEqual(['=t1', '=SUM(A1)', 'Gasto']);
    expect(new Date(createdAt).toISOString()).toBe(createdAt);
  });

  it('writes the header row first when ajustes exists but is empty', async () => {
    const fetchMock = sheetMock();
    vi.stubGlobal('fetch', fetchMock);
    await saveAdjustment(settings, 't1', 'Lazer', 'Gasto');
    const calls = fetchMock.mock.calls as unknown as Array<[URL, RequestInit | undefined]>;
    expect(calls.map(([, init]) => init?.method ?? 'GET')).toEqual(['GET', 'PUT', 'POST']);
    expect(calls[1][0].pathname).toContain('A1%3AE1');
    expect(calls[1][0].searchParams.get('valueInputOption')).toBe('RAW');
    expect(JSON.parse(String(calls[1][1]?.body)).values[0]).toEqual(['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em']);
    expect(calls[2][0].pathname).toContain(':append');
  });

  it('signals a missing ajustes tab', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: { message: "Unable to parse range: 'ajustes'!A1:E1" } }, 400)));
    await expect(saveAdjustment(settings, 't1', 'Lazer', 'Gasto')).rejects.toMatchObject({ code: 'MISSING_ADJUSTMENTS_SHEET' });
  });
});

describe('createAdjustmentsSheet', () => {
  it('adds the tab and writes the header row', async () => {
    const fetchMock = vi.fn(async () => json({}));
    vi.stubGlobal('fetch', fetchMock);
    await createAdjustmentsSheet(settings);
    const [first, second] = fetchMock.mock.calls as unknown as Array<[URL, RequestInit]>;
    expect(first[0].pathname).toMatch(/:batchUpdate$/);
    expect(JSON.parse(String(first[1].body)).requests[0].addSheet.properties.title).toBe('ajustes');
    expect(second[1].method).toBe('PUT');
    expect(second[0].searchParams.get('valueInputOption')).toBe('RAW');
    expect(JSON.parse(String(second[1].body)).values[0]).toEqual(['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em']);
  });
});

describe('account colors', () => {
  const parse = (contas: unknown[][]) => parseWorkbook({
    transacoes: [['transaction_id', 'account_id', 'data', 'valor'], ['t', 'a', '2026-12-01', -1]],
    contas, instituicoes: [['connection_id', 'nome', 'cor_clara', 'cor_escura'], ['c', 'Bank', '', '#FBEA68']],
  }).rows[0];
  const header = ['account_id', 'connection_id', 'apelido', 'cor_escura'];

  it('reads the optional color of an account with a label', () => {
    expect(parse([header, ['a', 'c', 'Invest', '#E5B520']])).toMatchObject({ account: 'Bank', color: '#fbea68', accountLabel: 'Invest', accountColor: '#e5b520' });
  });
  it('ignores a missing column, an invalid color and a color without a label', () => {
    for (const contas of [[['account_id', 'connection_id', 'apelido'], ['a', 'c', 'Invest']], [header, ['a', 'c', 'Invest', 'yellow']], [header, ['a', 'c', '', '#E5B520']]]) {
      expect(parse(contas).accountColor).toBeUndefined();
    }
  });
});
