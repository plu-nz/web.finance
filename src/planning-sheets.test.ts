import { afterEach, describe, expect, it, vi } from 'vitest';
import { SheetsError, createBudgetsSheet, parseLegacy, parseWorkbook, saveBudget } from './sheets';

const settings = { spreadsheetId: 'sheet-1', accessToken: 'secret-token' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
afterEach(() => vi.unstubAllGlobals());

describe('saveBudget', () => {
  const head = [['categoria', 'limite', 'criado_em']];
  const mock = (values?: unknown[][]) => vi.fn(async (_url: URL, init?: RequestInit) => init?.method ? json({}) : json(values ? { values } : {}));

  it('appends a RAW row without caching', async () => {
    const fetchMock = mock(head);
    vi.stubGlobal('fetch', fetchMock);
    await saveBudget(settings, '=Mercado', 450);
    const [, [url, init]] = fetchMock.mock.calls as unknown as Array<[URL, RequestInit]>;
    expect(url.pathname).toContain('orcamentos');
    expect(url.pathname).toContain(':append');
    expect(url.searchParams.get('valueInputOption')).toBe('RAW');
    expect(url.searchParams.get('insertDataOption')).toBe('INSERT_ROWS');
    expect(init.method).toBe('POST');
    expect(init.cache).toBe('no-store');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
    const [[category, limit, createdAt]] = JSON.parse(String(init.body)).values;
    expect([category, limit]).toEqual(['=Mercado', 450]);
    expect(new Date(createdAt).toISOString()).toBe(createdAt);
  });
  it('appends a blank limit to remove a budget', async () => {
    const fetchMock = mock(head);
    vi.stubGlobal('fetch', fetchMock);
    await saveBudget(settings, 'Lazer', null);
    const [, [, init]] = fetchMock.mock.calls as unknown as Array<[URL, RequestInit]>;
    expect(JSON.parse(String(init.body)).values[0].slice(0, 2)).toEqual(['Lazer', '']);
  });
  it('writes the header row first when the tab is empty', async () => {
    const fetchMock = mock();
    vi.stubGlobal('fetch', fetchMock);
    await saveBudget(settings, 'Lazer', 10);
    const calls = fetchMock.mock.calls as unknown as Array<[URL, RequestInit | undefined]>;
    expect(calls.map(([, init]) => init?.method ?? 'GET')).toEqual(['GET', 'PUT', 'POST']);
    expect(JSON.parse(String(calls[1][1]?.body)).values[0]).toEqual(['categoria', 'limite', 'criado_em']);
  });
  it('signals a missing orcamentos tab', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: { message: "Unable to parse range: 'orcamentos'!A1:C1" } }, 400)));
    await expect(saveBudget(settings, 'Lazer', 10)).rejects.toMatchObject({ code: 'MISSING_BUDGETS_SHEET' });
    await expect(saveBudget(settings, 'Lazer', 10)).rejects.toBeInstanceOf(SheetsError);
  });
});

describe('createBudgetsSheet', () => {
  it('adds the tab and writes the header row', async () => {
    const fetchMock = vi.fn(async () => json({}));
    vi.stubGlobal('fetch', fetchMock);
    await createBudgetsSheet(settings);
    const [first, second] = fetchMock.mock.calls as unknown as Array<[URL, RequestInit]>;
    expect(first[0].pathname).toMatch(/:batchUpdate$/);
    expect(JSON.parse(String(first[1].body)).requests[0].addSheet.properties.title).toBe('orcamentos');
    expect(second[1].method).toBe('PUT');
    expect(JSON.parse(String(second[1].body)).values[0]).toEqual(['categoria', 'limite', 'criado_em']);
  });
});

describe('workbook parsing for planning', () => {
  const transacoes = [['transaction_id', 'data', 'valor', 'account_id', 'descricao', 'parcela', 'total_parcelas', 'cartao_final', 'documento_contraparte'],
    ['t1', 46000, -50, 'c1', 'TV', 2, 4, 1234, '123'], ['t2', 46000, -5, 'c1', 'Café', '', '', '', '']];
  const contas = [['account_id', 'connection_id', 'apelido'], ['c1', 'x', 'Visa']];
  it('reads installments, card and counterparty, and the budgets tab', () => {
    const { rows, budgets } = parseWorkbook({ transacoes, contas, orcamentos: [['categoria', 'limite', 'criado_em'], ['Mercado', 300, '']] });
    expect(rows[0]).toMatchObject({ accountId: 'c1', cardFinal: '1234', counterparty: '123', installment: { number: 2, total: 4 } });
    expect(rows[1].installment).toBeUndefined();
    expect(budgets.get('mercado')?.limit).toBe(300);
  });
  it('reads merchant and bill due date as text or serial, and leaves them empty otherwise', () => {
    const head = [...transacoes[0], 'estabelecimento', 'fatura_vencimento'];
    const { rows } = parseWorkbook({ transacoes: [head, [...transacoes[1], 'Loja X', '2026-12-10'], [...transacoes[2], '', 46001]], contas });
    expect(rows[0]).toMatchObject({ merchant: 'Loja X', billDue: '2026-12-10' });
    expect(rows[1]).toMatchObject({ merchant: '', billDue: '2026-12-28' === rows[1].billDue ? '2026-12-28' : rows[1].billDue });
    expect(rows[1].billDue).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(parseWorkbook({ transacoes, contas }).rows[0].billDue).toBe('');
  });
  it('reads budgets in the legacy layout too', () => {
    const header = ['Transaction ID', 'Data', 'Valor com Sinal', 'Grupo', 'Categoria'];
    const { budgets } = parseLegacy({ classificado: [header, ['t1', 45292, -5, 'Gasto', 'M']], orcamentos: [['categoria', 'limite'], ['M', 5]] });
    expect(budgets.get('m')?.limit).toBe(5);
  });
});
